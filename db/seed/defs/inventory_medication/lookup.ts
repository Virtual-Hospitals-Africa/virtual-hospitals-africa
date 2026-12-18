import { sql } from 'kysely'
import { TrxOrDb } from '../../../../types.ts'
import { pMap } from '../../../../util/inParallel.ts'
import { asText } from '../../../helpers.ts'
import { ParsedMedication, ParsedMedicationWhoseIngredientsAreSnomedConcepts, ParsedMedicationWithSnomedConceptMedicinalProduct } from './shared.ts'
import { assert } from 'std/assert/assert.ts'
import { humanReadableJson } from '../../../../util/humanReadableJson.ts'
import { HAS_ACTIVE_INGREDIENT, IS_A, IS_MODIFICATION_OF } from '../../../../shared/snomed_concepts.ts'
import { loadClinicalDrugIndex, matchClinicalDrugs } from './clinical_drugs.ts'
import sortBy from '../../../../util/sortBy.ts'

export async function lookupDrugIngredientSnomedConceptIds(
  trx: TrxOrDb,
  ingredients: { name: string; forms: string[] }[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  const total = ingredients.length
  console.log(`Looking up SNOMED concepts for ${total} unique ingredient names...`)

  let i = 0
  await pMap(ingredients, async ({ name, forms }) => {
    i++
    if (i % 100 === 0 || i === 1 || i === total) {
      console.log(`  SNOMED lookup ${i}/${total}: "${name}"`)
    }
    const candidates = await trx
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

    if (candidates.length === 0) return

    // Re-rank with category and form boosts
    const forms_lower = forms.map((f) => f.toLowerCase())
    let best = candidates[0]
    let best_score = -1
    for (const candidate of candidates) {
      let score = Number(candidate.sim)
      if (candidate.category === 'substance') score += 0.1
      const concept_name_lower = candidate.name.toLowerCase()
      if (forms_lower.some((f) => concept_name_lower.includes(f))) score += 0.15
      if (score > best_score) {
        best = candidate
        best_score = score
      }
    }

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
      if (human_child) best = { ...human_child, sim: 1 }
    }

    result.set(name, best.id)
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
      // Find medicinal products that have a HAS_ACTIVE_INGREDIENT relationship
      // to a descendant-of-or-equal-to each of our ingredient SNOMED concepts
      let qb = trx
        .selectFrom('snomed_inferred_canonical_name_and_category')
        .select((eb) => [
          asText(eb, 'snomed_inferred_canonical_name_and_category.id').as('id'),
        ])
        .where('snomed_inferred_canonical_name_and_category.category', '=', 'medicinal product')
        .orderBy((eb) => eb('snomed_inferred_canonical_name_and_category.name', 'ilike', '%Product containing only%'), 'desc')

      for (const ingredient_snomed_concept_id of ingredient_concept_ids) {
        qb = qb.where(
          'snomed_inferred_canonical_name_and_category.id',
          'in',
          trx.selectFrom('snomed_relationship')
            .where('type_id', '=', HAS_ACTIVE_INGREDIENT.id)
            .select('source_id')
            .where((eb) =>
              eb.or([
                eb('destination_id', '=', ingredient_snomed_concept_id),
                eb(
                  'destination_id',
                  'in',
                  eb.selectFrom('snomed_relationship as modification')
                    .where('modification.type_id', '=', IS_MODIFICATION_OF.id)
                    .select('modification.destination_id')
                    .where('modification.source_id', '=', ingredient_snomed_concept_id),
                ),
              ])
            ),
        )
      }
      // Exclude products that have more active ingredients than we specified
      qb = qb.where(
        sql<boolean>`(
          SELECT COUNT(*) FROM snomed_relationship
          WHERE source_id = snomed_inferred_canonical_name_and_category.id
            AND type_id = ${HAS_ACTIVE_INGREDIENT.id}
        ) = ${ingredient_concept_ids.size}`,
      )
      // Store the promise before awaiting so parallel tasks with the same combination reuse it
      ingredient_combination_queries.set(ingredient_combination, qb.executeTakeFirst())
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
    const { clinical_drug_ids, unmatched_because, ingredients } = clinical_drug_match
    medications_with_medicinal_products.push({
      ...medication,
      snomed_concept_id: medicinal_product.id,
      clinical_drug_id: unmatched_because ? null : clinical_drug_ids[0],
      ingredients,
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
  const cell = (value: string) => value.replace(/\s+/g, ' ').trim()
  const header = ['country', 'registration_no', 'trade_name', 'applicant_name', 'form', 'doses', 'unmatched_because', 'candidates']
  const rows = misses.map(({ medication, unmatched_because, candidates }) =>
    [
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
    ].map(cell)
  )
  const sorted = sortBy(rows, (row) => row.join('\t'))
  return [header, ...sorted].map((row) => row.join('\t')).join('\n') + '\n'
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
        ingredients: dose.ingredients.map((ing) => ({
          ...ing,
          snomed_concept_id: snomed_by_name.get(ing.name)!,
        })),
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
