import { afterAll, beforeAll, describe, it } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { equal } from 'std/assert/equal.ts'
import type { ClinicalDrugOption, MedicinalProductBrand, MedicinalProductDetails, MedicinalProductOption } from '../../types.ts'
import type { Lang } from '../../shared/s_expression_schemas.ts'
import db from '../../db/db.ts'
import { snomed_concept_medicinal_product_brands } from '../../db/models/snomed_concept_medicinal_product_brands.ts'
import { snomed_concept_medicinal_product_options } from '../../db/models/snomed_concept_medicinal_product_options.ts'
import { medicationInFull } from '../../shared/medication_in_full.ts'
import {
  detailsWithBrand,
  medicationChoices,
  narrowed,
  optionsCoveredBy,
  strengthChoiceKey,
  withoutImplied,
  withRegisteredStrengths,
} from '../../shared/medication_options.ts'

type Product = { name: string; clinical_drugs: ClinicalDrugOption[]; options: MedicinalProductOption[]; brands: MedicinalProductBrand[] }
type Chosen = Parameters<typeof medicationChoices>[1]

const NOTHING_CHOSEN: Chosen = { form: null, route: null, strength: null }

// Every medicinal product with all it comes in and its South African brands, in as few queries as there are kinds of them
async function everyProduct(): Promise<Product[]> {
  const [options, brands, generics, covers, brand_of] = await Promise.all([
    snomed_concept_medicinal_product_options.findAll(db, {}),
    snomed_concept_medicinal_product_brands.findAll(db, {}),
    db.selectFrom('snomed_medicinal_product_generics as generic')
      .innerJoin('snomed_inferred_canonical_name_and_category as product', 'product.id', 'generic.id')
      .select(['product.id', 'product.name'])
      .execute(),
    db.selectFrom('snomed_medicinal_product_generics as generic')
      .innerJoin('snomed_concept_active_descendants_realized as descendants', 'descendants.ancestor_id', 'generic.id')
      .innerJoin('snomed_inferred_canonical_name_and_category as clinical_drug', 'clinical_drug.id', 'descendants.descendant_id')
      .where('clinical_drug.category', '=', 'clinical drug')
      .select(['generic.id as product_id', 'clinical_drug.id as clinical_drug_id'])
      .execute(),
    db.selectFrom('medications').select(['id', 'snomed_concept_id']).execute(),
  ])
  const option_by_id = new Map(options.map((option) => [option.clinical_drug.snomed_concept_id, option]))
  const options_by_product = Map.groupBy(covers, ({ product_id }) => String(product_id))
  const product_by_brand = new Map(brand_of.map(({ id, snomed_concept_id }) => [id, String(snomed_concept_id)]))
  const brands_by_product = Map.groupBy(brands, ({ medication_id }) => product_by_brand.get(medication_id))
  return generics.map(({ id, name }) => {
    const clinical_drugs = (options_by_product.get(String(id)) ?? []).map(({ clinical_drug_id }) => option_by_id.get(String(clinical_drug_id))!)
    const brands_of_product = brands_by_product.get(String(id)) ?? []
    return { name, clinical_drugs, options: withRegisteredStrengths(clinical_drugs, brands_of_product), brands: brands_of_product }
  })
}

// Entered in the modal with what it knows, then recorded and read back with what the server does, which is given
function readsTheSame(
  name: string,
  entering: MedicinalProductDetails,
  chosen: Chosen,
  serverDetails: (medication: Lang['medication']) => MedicinalProductDetails,
) {
  const choices = medicationChoices(entering, chosen)
  const pack = entering.brand?.doses.type === 'multi' ? entering.brand.doses : null
  const entered = narrowed({
    atom: 'medication',
    snomed_concept: { atom: 'snomed_concept', name, category: 'medicinal product' },
    form: choices.form && { atom: 'snomed_concept', ...choices.form },
    route: choices.route && { atom: 'snomed_concept', ...choices.route },
    doses: pack ?? choices.strength,
    medication_id: entering.brand?.medication_id ?? null,
  }, entering)
  const details = serverDetails(entered)
  // A pack on a schedule for each of its doses, as the modal starts with
  const schedules = (pack?.doses ?? []).map(({ description }) => ({
    dose_description: description,
    dosage: null,
    frequency: null,
    duration: null,
    start: null,
  }))
  const taking = { atom: 'taking_medication' as const, medication: entered, taken_for: null, schedules, notes: null }
  const { medication: recorded } = withoutImplied(taking, details)
  const as_entered = medicationInFull(entered, entering)
  const as_read = medicationInFull(recorded, details)
  return equal(as_entered, as_read) ? null : { name, brand: entering.brand?.name, chosen, as_entered, as_read }
}

// Each thing a health worker might choose of the options: nothing, only a form, route or strength, or all of them
function choicesAmong(options: MedicinalProductOption[]): Chosen[] {
  const chosen = options.flatMap((option): Chosen[] => {
    const form = option.form?.name ?? null
    const strengths = option.ingredients.map((ingredient) => ({
      ...ingredient.strength,
      ingredient: { atom: 'snomed_concept' as const, ...ingredient.strength_of },
    }))
    const strength = strengthChoiceKey({ type: 'single', strengths, per: option.per })
    const by_route = option.routes.flatMap(({ name: route }) => [{ ...NOTHING_CHOSEN, route }, { form, route, strength }])
    return [{ ...NOTHING_CHOSEN, form }, { ...NOTHING_CHOSEN, strength }, { ...NOTHING_CHOSEN, form, strength }, ...by_route]
  })
  return [...new Map([NOTHING_CHOSEN, ...chosen].map((each) => [JSON.stringify(each), each])).values()]
}

describe('a medication reads the same as entered and as recorded', () => {
  let products: Product[]
  beforeAll(async () => {
    products = await everyProduct()
  })
  afterAll(() => db.destroy())

  it('whatever is chosen of any medicinal product', () => {
    const differing = products.flatMap(({ name, options }) =>
      choicesAmong(options).map((chosen) =>
        readsTheSame(name, { options, brand: null }, chosen, ({ snomed_concept }) => ({
          options: optionsCoveredBy(snomed_concept, { options, brand: null }),
          brand: null,
        }))
      ).filter((difference) => difference !== null)
    )
    assert(products.some(({ options }) => options.length > 1))
    assertEquals(differing.slice(0, 3), [], `${differing.length} differ`)
  })

  it('for every brand, whatever is chosen with it', () => {
    let checked = 0
    const clinical_drugs = new Map(products.flatMap((product) => product.clinical_drugs.map((option) => [option.clinical_drug.snomed_concept_id, option])))
    const differing = products.flatMap(({ name, clinical_drugs: clinical_drugs_of_product, options, brands }) =>
      brands.flatMap((brand) => {
        const clinical_drug = brand.clinical_drug_id && clinical_drugs.get(brand.clinical_drug_id)
        assertEquals(!!clinical_drug, !!brand.clinical_drug_id, `The clinical drug of ${brand.name} was not found`)
        checked++
        // A few are found to be a clinical drug of another product, given beside the options of theirs
        const details = detailsWithBrand(options, brand, clinical_drug ? [clinical_drug] : [])
        const on_server = { options: clinical_drug ? [clinical_drug] : clinical_drugs_of_product, brand }
        return choicesAmong(clinical_drug ? [] : options)
          .map((chosen) => readsTheSame(name, details, chosen, () => on_server))
          .filter((difference) => difference !== null)
      })
    )
    assert(checked > 10_000, `Only ${checked} brands were checked`)
    assertEquals(differing.slice(0, 3), [], `${differing.length} differ`)
  })
})
