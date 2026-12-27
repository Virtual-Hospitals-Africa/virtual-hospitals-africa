import { ExpressionBuilder, sql } from 'kysely'
import { TrxOrDb } from '../../../../types.ts'
import type { DB } from '../../../../db.d.ts'
import { pMap } from '../../../../util/inParallel.ts'
import compactMap from '../../../../util/compactMap.ts'
import { groupBy } from '../../../../util/groupBy.ts'
import sortBy from '../../../../util/sortBy.ts'
import uniq from '../../../../util/uniq.ts'
import { asText } from '../../../helpers.ts'
import { namesOfEquivalent, namesOfIngredient } from './ingredient_names.ts'
import {
  ParsedIngredient,
  ParsedMedication,
  ParsedMedicationWhoseIngredientsAreSnomedConcepts,
  ParsedMedicationWithSnomedConceptMedicinalProduct,
} from './shared.ts'
import { assert } from 'std/assert/assert.ts'
import { equal } from 'std/assert/equal.ts'
import { humanReadableJson } from '../../../../util/humanReadableJson.ts'
import { HAS_ACTIVE_INGREDIENT, IS_A, IS_MODIFICATION_OF } from '../../../../shared/snomed_concepts.ts'
import { loadClinicalDrugIndex, matchClinicalDrugs } from './clinical_drugs.ts'
import { toTsv } from './left_out.ts'

type Candidate = { id: string; name: string; category: string; sim: number }

// The substances with one of the names as a term, by that name in lower case. All at once, as looking for terms like a name is slow.
async function candidatesByTerm(trx: TrxOrDb, names: string[]): Promise<Map<string, Candidate[]>> {
  if (!names.length) return new Map()
  const rows = await trx
    .selectFrom('snomed_description')
    .innerJoin(
      'snomed_inferred_canonical_name_and_category',
      'snomed_inferred_canonical_name_and_category.id',
      'snomed_description.concept_id',
    )
    .where((eb) => eb(eb.fn<string>('lower', ['term']), 'in', uniq(names.map((name) => name.toLowerCase()))))
    .where('category', '=', 'substance')
    .select((eb) => [
      asText(eb, 'snomed_inferred_canonical_name_and_category.id').as('id'),
      'snomed_inferred_canonical_name_and_category.name',
      'snomed_inferred_canonical_name_and_category.category',
      eb.fn<string>('lower', ['term']).as('term'),
      sql<number>`similarity(term, snomed_inferred_canonical_name_and_category.name)`.as('sim_to_name'),
    ])
    .distinct()
    // Dimeticone over simeticone for "DIMETHICONE", a term of both, and always the same one
    .orderBy('sim_to_name', 'desc')
    .orderBy('id')
    .execute()
  const by_term = new Map<string, Candidate[]>()
  for (const [term, concepts] of groupBy(rows, 'term')) by_term.set(term, concepts.map((concept) => ({ ...concept, sim: 1 })))
  return by_term
}

// The concept with the term most like the name, and whether it is the very term but for case and punctuation
async function mostAlike(trx: TrxOrDb, name: string, forms: string[], by_term: Map<string, Candidate[]>) {
  const candidates: Candidate[] = by_term.get(name.toLowerCase()) ?? await trx
    .selectFrom('snomed_inferred_canonical_name_and_category')
    .innerJoin(
      'snomed_description',
      'snomed_inferred_canonical_name_and_category.id',
      'snomed_description.concept_id',
    )
    .select((eb) => [
      asText(eb, 'snomed_inferred_canonical_name_and_category.id').as('id'),
      'snomed_inferred_canonical_name_and_category.name',
      'snomed_inferred_canonical_name_and_category.category',
      sql<number>`max(similarity(term, ${name}))`.as('sim'),
    ])
    .where('category', 'in', ['substance', 'medicinal product'])
    .where(sql<boolean>`term % ${name}`)
    .groupBy('snomed_inferred_canonical_name_and_category.id')
    .orderBy(sql<number>`max(similarity(term, ${name}))`, 'desc')
    .limit(5)
    .execute()

  // Re-rank with category, name and form boosts
  const forms_lower = forms.map((f) => f.toLowerCase())
  const ranked = sortBy(candidates, (candidate) => {
    let score = Number(candidate.sim)
    if (candidate.category === 'substance') score += 0.1
    const concept_name_lower = candidate.name.toLowerCase()
    // "Lutropin alfa" over "Lutropin, beta subunit", of which it is a term too
    if (concept_name_lower === name.toLowerCase()) score += 0.05
    if (forms_lower.some((f) => concept_name_lower.includes(f))) score += 0.15
    return -score
  })
  const best = ranked.at(0)
  return best && { ...best, exact: Number(best.sim) >= 1 }
}

/*
  The concept that has one of the names as a term, the first that any does. Failing that, the one
  with a term most like the first name, as names are misspelled on the registers.
*/
async function conceptNamed(trx: TrxOrDb, names: string[], forms: string[], by_term: Map<string, Candidate[]>) {
  let most_alike: Awaited<ReturnType<typeof mostAlike>>
  for (const name of names) {
    const concept = await mostAlike(trx, name, forms, by_term)
    if (concept?.exact) return { ...concept, name_matched: name }
    most_alike ??= concept
  }
  return most_alike && { ...most_alike, name_matched: names[0] }
}

// Of what ingredients are registered as equivalent to. Only what SNOMED has a term for, as these are said loosely: "FREE BASE".
async function lookupEquivalentSnomedConceptIds(trx: TrxOrDb, equivalents: string[]): Promise<Map<string, string>> {
  const by_term = await candidatesByTerm(trx, equivalents.flatMap(namesOfEquivalent))
  const result = new Map<string, string>()
  for (const equivalent_to of equivalents) {
    const [substance] = namesOfEquivalent(equivalent_to).flatMap((name) => by_term.get(name.toLowerCase()) ?? [])
    if (substance) result.set(equivalent_to, substance.id)
  }
  return result
}

function nameOfEquivalent({ equivalent_to }: ParsedIngredient): string | undefined {
  return typeof equivalent_to === 'object' ? equivalent_to.name : equivalent_to
}

export async function lookupDrugIngredientSnomedConceptIds(
  trx: TrxOrDb,
  ingredients: { name: string; forms: string[] }[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  const total = ingredients.length
  console.log(`Looking up SNOMED concepts for ${total} unique ingredient names...`)
  const by_term = await candidatesByTerm(trx, ingredients.flatMap(({ name }) => namesOfIngredient(name)))

  let i = 0
  await pMap(ingredients, async ({ name: registered_name, forms }) => {
    i++
    if (i % 100 === 0 || i === 1 || i === total) {
      console.log(`  SNOMED lookup ${i}/${total}: "${registered_name}"`)
    }
    const concept = await conceptNamed(trx, namesOfIngredient(registered_name), forms, by_term)
    if (!concept) return
    const name = concept.name_matched
    let best: { id: string; category: string } = concept

    // If the best match is a substance, also try "<name> human" to find an immediate IS-A child
    // that is a more specific human variant (e.g. "ALBUMIN" → "Albumin human").
    // We require the child's canonical name to start with "<name> human" to avoid false positives.
    if (best.category === 'substance') {
      const human_name_prefix = `${name.toLowerCase()} human`
      const human_child = await trx
        .selectFrom('snomed_inferred_canonical_name_and_category')
        .innerJoin('snomed_relationship as is_a', (join) =>
          join
            .onRef('is_a.source_id', '=', 'snomed_inferred_canonical_name_and_category.id')
            .on('is_a.type_id', '=', IS_A.id)
            .on('is_a.active', '=', true)
            .on('is_a.destination_id', '=', best.id))
        .select((eb) => [
          asText(eb, 'snomed_inferred_canonical_name_and_category.id').as('id'),
          'snomed_inferred_canonical_name_and_category.name',
          'snomed_inferred_canonical_name_and_category.category',
        ])
        .where('snomed_inferred_canonical_name_and_category.category', '=', 'substance')
        .where(sql<boolean>`lower(snomed_inferred_canonical_name_and_category.name) like ${human_name_prefix + '%'}`)
        .limit(1)
        .executeTakeFirst()
      if (human_child) best = human_child
    }

    result.set(registered_name, best.id)
  })

  console.log(`  SNOMED lookups complete: ${result.size}/${total} matched`)
  return result
}

// The medicinal product named for exactly the clinical drug's active ingredients, as in "Product containing only amoxicillin"
function medicinalProductOf(trx: TrxOrDb, clinical_drug_id: string) {
  return trx
    .selectFrom('snomed_concept_active_descendants_realized as descendants')
    .innerJoin('snomed_inferred_canonical_name_and_category as medicinal_product', 'medicinal_product.id', 'descendants.ancestor_id')
    .where('descendants.descendant_id', '=', clinical_drug_id)
    .where('medicinal_product.category', '=', 'medicinal product')
    .where('medicinal_product.name', 'like', 'Product containing only %')
    .select((eb) => asText(eb, 'medicinal_product.id').as('id'))
    .orderBy('medicinal_product.name')
    .executeTakeFirst()
}

/*
  Medicinal products of the active ingredients given and no others, each of them one given or what
  it is a modification of ("amoxicillin" for amoxicillin trihydrate). The one of most of the very
  ingredients given comes first, as procaine benzylpenicillin has its own product and is not to be
  recorded as benzylpenicillin.

  SNOMED keeps the relationships it has retired, as inactive.
*/
function medicinalProductsOfIngredients(trx: TrxOrDb, ingredient_ids: string[], { include_retired }: { include_retired: boolean }) {
  const activeIngredients = (eb: ExpressionBuilder<DB, 'snomed_inferred_canonical_name_and_category'>) =>
    eb.selectFrom('snomed_relationship as active_ingredient')
      .whereRef('active_ingredient.source_id', '=', 'snomed_inferred_canonical_name_and_category.id')
      .where('active_ingredient.type_id', '=', HAS_ACTIVE_INGREDIENT.id)
      .$if(!include_retired, (qb) => qb.where('active_ingredient.active', '=', true))

  return trx
    .selectFrom('snomed_inferred_canonical_name_and_category')
    .select((eb) => asText(eb, 'snomed_inferred_canonical_name_and_category.id').as('id'))
    .where('snomed_inferred_canonical_name_and_category.category', '=', 'medicinal product')
    .where((eb) =>
      eb.and(ingredient_ids.map((ingredient_id) =>
        eb(
          'snomed_inferred_canonical_name_and_category.id',
          'in',
          trx.selectFrom('snomed_relationship')
            .where('type_id', '=', HAS_ACTIVE_INGREDIENT.id)
            .$if(!include_retired, (qb) => qb.where('active', '=', true))
            .where((eb_ingredient) =>
              eb_ingredient.or([
                eb_ingredient('destination_id', '=', ingredient_id),
                eb_ingredient(
                  'destination_id',
                  'in',
                  trx.selectFrom('snomed_relationship as modification')
                    .where('modification.type_id', '=', IS_MODIFICATION_OF.id)
                    .where('modification.source_id', '=', ingredient_id)
                    .$if(!include_retired, (qb) => qb.where('modification.active', '=', true))
                    .select('modification.destination_id'),
                ),
              ])
            )
            .select('source_id'),
        )
      ))
    )
    /*
      Exclude products that have active ingredients other than we specified. There may be fewer than
      we specified, where two are modifications of one substance: betamethasone sodium phosphate and
      betamethasone acetate are both betamethasone.
    */
    .where((eb) =>
      eb.not(eb.exists(
        activeIngredients(eb)
          .where('active_ingredient.destination_id', 'not in', ingredient_ids)
          .where(
            'active_ingredient.destination_id',
            'not in',
            trx.selectFrom('snomed_relationship as modification')
              .where('modification.type_id', '=', IS_MODIFICATION_OF.id)
              .where('modification.source_id', 'in', ingredient_ids)
              .$if(!include_retired, (qb) => qb.where('modification.active', '=', true))
              .select('modification.destination_id'),
          )
          .select('active_ingredient.id'),
      ))
    )
    .where((eb) => eb(activeIngredients(eb).select(eb.fn.countAll().as('count')), '<=', ingredient_ids.length))
    .orderBy((eb) => eb('snomed_inferred_canonical_name_and_category.name', 'ilike', '%Product containing only%'), 'desc')
    .orderBy(
      (eb) => activeIngredients(eb).where('active_ingredient.destination_id', 'in', ingredient_ids).select(eb.fn.countAll().as('count')),
      'desc',
    )
    // The least qualified of any still alike, and always the same one
    .orderBy((eb) => eb.fn('length', ['snomed_inferred_canonical_name_and_category.name']))
    .orderBy('snomed_inferred_canonical_name_and_category.id')
}

// The ingredients with any polymer of a given size as the polymer of any size: "Dextran" for "Dextran 1"
async function ofAnySize(trx: TrxOrDb, ingredient_ids: string[]): Promise<string[]> {
  const parents = await trx
    .selectFrom('snomed_relationship as is_a')
    .innerJoin('snomed_inferred_canonical_name_and_category as ingredient', 'ingredient.id', 'is_a.source_id')
    .innerJoin('snomed_inferred_canonical_name_and_category as parent', 'parent.id', 'is_a.destination_id')
    .where('is_a.source_id', 'in', ingredient_ids)
    .where('is_a.type_id', '=', IS_A.id)
    .where('is_a.active', '=', true)
    .where('parent.category', '=', 'substance')
    .select((eb) => [asText(eb, 'ingredient.id').as('id'), 'ingredient.name', asText(eb, 'parent.id').as('parent_id'), 'parent.name as parent_name'])
    .execute()
  return ingredient_ids.map((ingredient_id) =>
    parents.find(({ id, name, parent_name }) => id === ingredient_id && /^ \d+$/.test(name.replace(parent_name, '')))?.parent_id ?? ingredient_id
  )
}

/*
  Retired relationships are a last resort: some ingredients are known to be of a medicinal product
  only through them. After that, a polymer whose size has no product is of the product of any size.
*/
async function medicinalProductOfIngredients(trx: TrxOrDb, ingredient_ids: string[]) {
  const product = await medicinalProductsOfIngredients(trx, ingredient_ids, { include_retired: false }).executeTakeFirst() ??
    await medicinalProductsOfIngredients(trx, ingredient_ids, { include_retired: true }).executeTakeFirst()
  if (product) return product

  const of_any_size = await ofAnySize(trx, ingredient_ids)
  if (equal(of_any_size, ingredient_ids)) return undefined
  return await medicinalProductsOfIngredients(trx, of_any_size, { include_retired: false }).executeTakeFirst()
}

/*
  Each medication is recorded as the medicinal product of its active ingredients, which is what a
  patient may be searched for as taking, and as the clinical drug it is when that can be told
  precisely, see ./clinical_drugs.ts
*/
export async function lookupMedicationSnomedConceptIds(
  trx: TrxOrDb,
  medications: ParsedMedicationWhoseIngredientsAreSnomedConcepts[],
) {
  console.log('  Indexing SNOMED clinical drugs...')
  const clinical_drug_index = await loadClinicalDrugIndex(trx)
  console.log(`  Looking up SNOMED products for ${medications.length} medications via HAS_ACTIVE_INGREDIENT relationships...`)

  // Cache promises by ingredient combination string so identical queries are only fired once
  const ingredient_combination_queries = new Map<string, ReturnType<typeof Promise.resolve<{ id: string } | undefined>>>()

  const total = medications.length
  let i = 0
  const results = await pMap(medications, async (medication) => {
    i++
    if (i % 100 === 0 || i === 1 || i === total) {
      console.log(`  SNOMED lookup ${i}/${total}`)
    }

    const clinical_drug_match = matchClinicalDrugs(clinical_drug_index, medication)

    const ingredient_concept_ids = new Set<string>()
    for (const dose of medication.doses) {
      for (const ingredient of dose.ingredients) {
        ingredient_concept_ids.add(ingredient.snomed_concept_id)
      }
    }
    const ingredient_combination = [...ingredient_concept_ids].sort().join('/')

    if (!ingredient_combination_queries.has(ingredient_combination)) {
      // Store the promise before awaiting so parallel tasks with the same combination reuse it
      ingredient_combination_queries.set(ingredient_combination, medicinalProductOfIngredients(trx, [...ingredient_concept_ids]))
    }

    const by_ingredients = await ingredient_combination_queries.get(ingredient_combination)!
    // Some ingredients are only found to be one of the medicinal product's through the clinical drug they matched
    const [clinical_drug_id] = clinical_drug_match.clinical_drug_ids
    const medicinal_product = by_ingredients ?? (clinical_drug_id ? await medicinalProductOf(trx, clinical_drug_id) : undefined)
    return { medication, medicinal_product, clinical_drug_match }
  })

  const medications_with_medicinal_products: ParsedMedicationWithSnomedConceptMedicinalProduct[] = []
  const failures: ParsedMedicationWhoseIngredientsAreSnomedConcepts[] = []
  const clinical_drug_misses: ClinicalDrugMiss[] = []
  const clinical_drug_names = new Map(clinical_drug_index.clinical_drugs.map(({ id, name }) => [id, name]))

  for (const { medication, medicinal_product, clinical_drug_match } of results) {
    if (!medicinal_product) {
      failures.push(medication)
      continue
    }
    const { clinical_drug_ids, unmatched_because, ingredients_of_doses } = clinical_drug_match
    medications_with_medicinal_products.push({
      ...medication,
      snomed_concept_id: medicinal_product.id,
      clinical_drug_id: unmatched_because ? null : clinical_drug_ids[0],
      ingredients_of_doses,
    })
    if (unmatched_because) {
      clinical_drug_misses.push({
        medication,
        unmatched_because,
        candidates: clinical_drug_ids.map((id) => clinical_drug_names.get(id) ?? id),
      })
    }
  }

  const precisely = medications_with_medicinal_products.filter(({ clinical_drug_id }) => clinical_drug_id).length
  console.log(`  Medication SNOMED lookups: ${medications_with_medicinal_products.length}/${medications.length} matched, ${failures.length} failures`)
  console.log(`  Clinical drugs: ${precisely} known precisely, ${clinical_drug_misses.length} not`)
  return { medications_with_medicinal_products, failures, clinical_drug_misses }
}

type ClinicalDrugMiss = {
  medication: ParsedMedicationWhoseIngredientsAreSnomedConcepts
  unmatched_because: string
  // The clinical drugs it could be, when several fit
  candidates: string[]
}

// One line per medication not known to be precisely one clinical drug, to see what is to be done about them
function clinicalDrugMissesTsv(misses: ClinicalDrugMiss[]): string {
  const header = ['country', 'registration_no', 'trade_name', 'applicant_name', 'form', 'doses', 'unmatched_because', 'candidates']
  const rows = misses.map(({ medication, unmatched_because, candidates }) => [
    medication.country,
    medication.registration_no,
    medication.trade_name,
    medication.applicant_name,
    medication.form,
    medication.doses.map(({ value, units, form, ingredients }) =>
      `${value} ${units ?? form}: ${ingredients.map(({ name, strength }) => strength ? `${name} ${strength.value} ${strength.units}` : name).join(' + ')}`
    ).join('; '),
    unmatched_because,
    candidates.join(' | '),
  ])
  return toTsv(header, rows)
}

export async function performLookups(trx: TrxOrDb, medications: ParsedMedication[], opts: { write_failure_files: boolean }) {
  // Collect unique ingredient names and the forms they appear with
  const forms_by_ingredient = new Map<string, Set<string>>()
  const example_medications = new Map<string, ParsedMedication>()
  for (const medication of medications) {
    for (const dose of medication.doses) {
      for (const { name } of dose.ingredients) {
        let forms = forms_by_ingredient.get(name)
        if (!forms) {
          forms = new Set()
          forms_by_ingredient.set(name, forms)
          example_medications.set(name, medication)
        }
        forms.add(medication.form)
      }
    }
  }
  const ingredient_lookups = [...forms_by_ingredient].map(([name, forms]) => ({ name, forms: [...forms] }))
  console.log(`Found ${ingredient_lookups.length} unique ingredient names across ${medications.length} medications`)

  // Look up SNOMED concepts for each ingredient name (with form context for ranking)
  const snomed_by_name = await lookupDrugIngredientSnomedConceptIds(trx, ingredient_lookups)
  const all_ingredients = medications.flatMap(({ doses }) => doses.flatMap(({ ingredients }) => ingredients))
  const snomed_by_equivalent = await lookupEquivalentSnomedConceptIds(trx, uniq(compactMap(all_ingredients, nameOfEquivalent)))

  // Identify failed lookups
  const failed_names = new Set<string>()
  const failed_snomed: { name: string; medication: ParsedMedication }[] = []
  for (const name of forms_by_ingredient.keys()) {
    if (!snomed_by_name.has(name)) {
      failed_names.add(name)
      failed_snomed.push({ name, medication: example_medications.get(name)! })
    }
  }

  if (failed_names.size) {
    const message = `SNOMED failures: ${failed_names.size} ingredient names had no match`
    assert(opts.write_failure_files, message)
    console.log(message)
    Deno.writeTextFileSync(
      './db/resources/12_inventory_medication_snomed_failed_lookups.json',
      humanReadableJson(failed_snomed),
    )
  }

  // Filter to medications where all ingredients have SNOMED matches, and attach snomed_concept_id to each ingredient
  const valid_medications: ParsedMedicationWhoseIngredientsAreSnomedConcepts[] = medications
    .filter((medication) => medication.doses.every((dose) => dose.ingredients.every(({ name }) => snomed_by_name.has(name))))
    .map((medication) => ({
      ...medication,
      doses: medication.doses.map((dose) => ({
        ...dose,
        ingredients: dose.ingredients.map((ing) => {
          const equivalent_to_snomed_concept_id = snomed_by_equivalent.get(nameOfEquivalent(ing) ?? '')
          return {
            ...ing,
            snomed_concept_id: snomed_by_name.get(ing.name)!,
            ...(equivalent_to_snomed_concept_id && { equivalent_to_snomed_concept_id }),
          }
        }),
      })),
    }))
  console.log(`Filtered to ${valid_medications.length}/${medications.length} medications (all ingredients have SNOMED matches)`)

  // Look up SNOMED concepts for each medication as a whole product
  console.log('Looking up SNOMED concepts for medications...')
  const { medications_with_medicinal_products, failures: medication_snomed_failures, clinical_drug_misses } = await lookupMedicationSnomedConceptIds(
    trx,
    valid_medications,
  )

  if (opts.write_failure_files) {
    Deno.writeTextFileSync(
      './db/resources/12_inventory_medication_clinical_drug_failed_matches.tsv',
      clinicalDrugMissesTsv(clinical_drug_misses),
    )
  }

  if (medication_snomed_failures.length) {
    const failed_lookups_json = humanReadableJson(medication_snomed_failures)
    assert(opts.write_failure_files, failed_lookups_json)
    Deno.writeTextFileSync(
      './db/resources/12_inventory_medication_snomed_product_failed_lookups.json',
      failed_lookups_json,
    )
  }

  return medications_with_medicinal_products
}
