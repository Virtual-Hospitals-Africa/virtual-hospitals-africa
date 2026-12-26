import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { snomed_concept_medicinal_product_brands } from '../../db/models/snomed_concept_medicinal_product_brands.ts'
import { snomed_concept_medicinal_product_options } from '../../db/models/snomed_concept_medicinal_product_options.ts'

const ONLY_AMOXICILLIN = '774586009'

describeParallel('db/models/snomed_concept_medicinal_product_brands.ts', () => {
  afterAll(() => db.destroy())

  itParallel('gives the brands of a medicinal product by id or by name', async () => {
    const [by_id, by_name] = await Promise.all([
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_id: ONLY_AMOXICILLIN }),
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: 'Product containing only amoxicillin' }),
    ])
    assertEquals(by_id, by_name)
    assertEquals(by_id.find((brand) => brand.name === 'ADCO-AMOXYCILLIN 125 mg/5 ml')?.detail, 'Amoxicillin 25 mg/mL suspension')
    assert(!by_id.some((brand) => brand.name === 'ADIPEN SF'), 'ADIPEN SF also contains clavulanic acid')
  })

  itParallel('says which clinical drug a brand is, among the options of its medicinal product', async () => {
    const [brands, options] = await Promise.all([
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_id: ONLY_AMOXICILLIN }),
      snomed_concept_medicinal_product_options.findAll(db, { medicinal_product_id: ONLY_AMOXICILLIN }),
    ])
    const brand = brands.find(({ name }) => name === 'ADCO-AMOXYCILLIN 125 mg/5 ml')
    const option = options.find(({ clinical_drug }) => clinical_drug.snomed_concept_id === brand?.clinical_drug_id)
    assertEquals(option?.form?.name, 'Suspension')
  })

  itParallel('says whether the detail of a brand states its strength, which takes one for every ingredient', async () => {
    const [atomoxetine, co_amoxyclav] = await Promise.all([
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: 'Product containing only atomoxetine' }),
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: 'Product containing only amoxicillin and clavulanic acid' }),
    ])
    const stated = (brands: typeof atomoxetine, name: string) => {
      const brand = brands.find((candidate) => candidate.name === name)
      return brand && { detail: brand.detail, strength_stated: brand.strength_stated }
    }
    assertEquals(stated(co_amoxyclav, 'BETACLAV 375'), { detail: 'Amoxicillin 250 mg + clavulanic acid 125 mg tablet', strength_stated: true })
    // Registered without a strength
    assertEquals(stated(atomoxetine, 'ATTENTRA 40'), { detail: 'Atomoxetine capsule', strength_stated: false })
    // Registered with the strength of only one of its ingredients
    assertEquals(stated(co_amoxyclav, 'CLAMENTIN SF'), { detail: 'Amoxicillin + clavulanic acid suspension', strength_stated: false })
  })

  itParallel("gives only the brands available in the server's country unless asked for all", async () => {
    // Registered as NORVASC in Zimbabwe, but as NORVASC TABLETS in South Africa
    const terms = { medicinal_product_name: 'Product containing only amlodipine' }
    const [available, all] = await Promise.all([
      snomed_concept_medicinal_product_brands.findAll(db, terms),
      snomed_concept_medicinal_product_brands.findAll(db, { ...terms, all_countries: true }),
    ])
    assert(!available.some((brand) => brand.name === 'NORVASC'))
    assert(all.some((brand) => brand.name === 'NORVASC'))
  })

  itParallel('gives a brand once for each strength and form it is registered in', async () => {
    // SANDOZ CO-AMOXYCLAV 1000 is registered twice, alike
    const [brands, registrations] = await Promise.all([
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: 'Product containing only amoxicillin and clavulanic acid' }),
      db.selectFrom('medications').where('trade_name', '=', 'SANDOZ CO-AMOXYCLAV 1000').select('id').execute(),
    ])
    assertEquals(registrations.length, 2)
    assertEquals(brands.filter((brand) => brand.name === 'SANDOZ CO-AMOXYCLAV 1000').length, 1)
    const keys = brands.map((brand) => `${brand.name}|${brand.detail}`)
    assertEquals(keys.length, new Set(keys).size)
  })
})
