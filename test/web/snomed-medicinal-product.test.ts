import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import type { MedicinalProductBrand, MedicinalProductOption } from '../../types.ts'
import db from '../../db/db.ts'
import { addTestEmployeeWithSession } from 'test/_helpers/employees.ts'
import { createTestOrganization } from 'test/_helpers/organizations.ts'
import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import waitUntilTestServerUp from 'test/_helpers/waitUntilTestServerUp.ts'
import { assertMatches } from '../../util/assertMatches.ts'

async function nurse() {
  const clinic = await createTestOrganization(db)
  return addTestEmployeeWithSession(db, { role: 'nurse', organization_id: clinic.id })
}

describeParallel('/app/snomed/medicinal-product', () => {
  before(waitUntilTestServerUp)
  afterAll(() => db.destroy())

  itParallel('searches medicinal products by active ingredient', async () => {
    const { fetchJSON } = await nurse()
    const first_page = await fetchJSON('/app/snomed/medicinal-product?search=cetirizine')
    assertMatches(first_page, { page: 1, rows_per_page: 10 })
    const [{ options, ...first }] = first_page.results
    assertEquals(first, {
      type: 'medicinal product',
      id: '775140005',
      name: 'Cetirizine',
      snomed_concept: { snomed_concept_id: '775140005', name: 'Product containing only cetirizine', category: 'medicinal product' },
      brand: null,
    })
    // With what it comes in, so that nothing more is fetched to show it
    assertMatches(
      options.find((option: MedicinalProductOption) => option.form?.name === 'Tablet' && option.ingredients[0].strength.value === 10),
      {
        clinical_drug: { category: 'clinical drug' },
        medicinal_product_form: { name: 'Product containing only cetirizine in oral dose form' },
        routes: [{ name: 'Oral', category: 'intended site' }],
        ingredients: [{ name: 'Cetirizine hydrochloride', strength: { value: 10, units: 'mg' } }],
        dosage_units: 'tablet',
        per: null,
      },
    )
  })

  itParallel('gives only the brands, not the medicine itself, when only a brand matched', async () => {
    const { fetchJSON } = await nurse()
    const { results } = await fetchJSON('/app/snomed/medicinal-product?search=BETACLAV+375')
    const [first, ...others] = results
    assertMatches(first, {
      type: 'brand',
      name: 'Amoxicillin + clavulanic acid sold as BETACLAV 375',
      snomed_concept: { name: 'Product containing only amoxicillin and clavulanic acid', category: 'medicinal product' },
      brand: { name: 'BETACLAV 375', detail: 'Amoxicillin 250 mg + clavulanic acid 125 mg tablet', form: 'tablet', dosage_units: 'tablet' },
    })
    assertEquals(first.id, first.brand.medication_id)
    assertEquals(
      first.options.map((option: MedicinalProductOption) => option.clinical_drug?.snomed_concept_id),
      [first.brand.clinical_drug_id],
      'It comes only as the clinical drug the brand is',
    )
    assertEquals(others, [])
  })

  itParallel('gives the container a brand comes in with it, found by its own name or among those of its product', async () => {
    const { fetchJSON } = await nurse()
    const [{ results }, { brands }] = await Promise.all([
      fetchJSON('/app/snomed/medicinal-product?search=ACCORD+IRINOTECAN+100'),
      fetchJSON(`/app/snomed/medicinal-product-brands?${new URLSearchParams({ name: 'Product containing only irinotecan' })}`),
    ])
    const containers = [
      ...results.map(({ brand }: { brand: MedicinalProductBrand }) => brand),
      ...brands,
    ].filter((brand: MedicinalProductBrand) => brand.name === 'ACCORD IRINOTECAN 100').map((brand: MedicinalProductBrand) => brand.container)
    const five_ml_vial = { units: 'vial', volume: { value: 5, units: 'mL' } }
    assertEquals(containers, [five_ml_vial, five_ml_vial])
  })

  describeParallel('/app/snomed/medicinal-product-of', () => {
    itParallel('gives the medicinal product a medication on record is of', async () => {
      const { fetchJSON } = await nurse()
      const name = 'Product containing only cetirizine in oral dose form'
      const { product, details } = await fetchJSON(
        `/app/snomed/medicinal-product-of?${new URLSearchParams({ name, category: 'medicinal product form' })}`,
      )
      assertMatches(product, { type: 'medicinal product', name: 'Cetirizine', brand: null })
      assert(details.options.length > 0)
      assert(details.options.every((option: MedicinalProductOption) => option.medicinal_product_form?.name === name))
    })

    itParallel('responds 400 without a medication', async () => {
      const { fetch } = await nurse()
      const response = await fetch('/app/snomed/medicinal-product-of?name=cetirizine', { headers: { Accept: 'application/json' } })
      await response.body?.cancel()
      assertEquals(response.status, 400)
    })
  })

  describeParallel('/app/snomed/medicinal-product-brands', () => {
    itParallel('gives the brands of a medicinal product, each once per form and strength', async () => {
      const { fetchJSON } = await nurse()
      const { brands } = await fetchJSON(
        `/app/snomed/medicinal-product-brands?${new URLSearchParams({ name: 'Product containing only amoxicillin' })}`,
      )
      const keys: string[] = brands.map((brand: { name: string; detail: string }) => `${brand.name} ${brand.detail}`)
      assert(keys.includes('ADCO-AMOXYCILLIN 125 mg/5 ml Amoxicillin 25 mg/mL suspension'))
      assertEquals(keys.length, new Set(keys).size)
    })

    itParallel('gives the clinical drug of a brand that is one of another product', async () => {
      // ZINERYT is registered as erythromycin and zinc, and found to be a clinical drug of erythromycin and zinc acetate
      const zineryt = await db.selectFrom('medications')
        .innerJoin('snomed_inferred_canonical_name_and_category as product', 'product.id', 'medications.snomed_concept_id')
        .where('medications.trade_name', '=', 'ZINERYT')
        .where('medications.clinical_drug_id', 'is not', null)
        .select(['product.name as product_name', 'medications.clinical_drug_id'])
        .executeTakeFirstOrThrow()
      const { fetchJSON } = await nurse()
      const { brands, clinical_drugs } = await fetchJSON(
        `/app/snomed/medicinal-product-brands?${new URLSearchParams({ name: zineryt.product_name })}`,
      )
      const brand = brands.find(({ name }: { name: string }) => name === 'ZINERYT')
      assertEquals(brand.clinical_drug_id, String(zineryt.clinical_drug_id))
      assert(
        clinical_drugs.some((option: MedicinalProductOption) => option.clinical_drug?.snomed_concept_id === brand.clinical_drug_id),
        'Nothing more is fetched to show it',
      )
    })

    itParallel('responds 400 without a medicinal product', async () => {
      const { fetch } = await nurse()
      const response = await fetch('/app/snomed/medicinal-product-brands', { headers: { Accept: 'application/json' } })
      await response.body?.cancel()
      assertEquals(response.status, 400)
    })
  })
})
