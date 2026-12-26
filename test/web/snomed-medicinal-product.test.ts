import { afterAll, before } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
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
    const [first] = first_page.results
    assertEquals(first, {
      type: 'medicinal product',
      id: '775140005',
      name: 'Cetirizine',
      snomed_concept: { snomed_concept_id: '775140005', name: 'Product containing only cetirizine', category: 'medicinal product' },
    })
  })

  itParallel('gives only the brands, not the medicine itself, when only a brand matched', async () => {
    const { fetchJSON } = await nurse()
    const { results } = await fetchJSON('/app/snomed/medicinal-product?search=BETACLAV+375')
    const [first, ...others] = results
    assertMatches(first, {
      type: 'brand',
      name: 'Amoxicillin + clavulanic acid sold as BETACLAV 375',
      snomed_concept: { name: 'Product containing only amoxicillin and clavulanic acid', category: 'medicinal product' },
      brand: { name: 'BETACLAV 375', detail: 'Amoxicillin 250 mg + clavulanic acid 125 mg tablet' },
    })
    assertEquals(first.id, first.brand.medication_id)
    assertEquals(others, [])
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

    itParallel('responds 400 without a medicinal product', async () => {
      const { fetch } = await nurse()
      const response = await fetch('/app/snomed/medicinal-product-brands', { headers: { Accept: 'application/json' } })
      await response.body?.cancel()
      assertEquals(response.status, 400)
    })
  })

  describeParallel('/app/snomed/medicinal-product-options', () => {
    itParallel('gives the options of a medicinal product by name or by id', async () => {
      const { fetchJSON } = await nurse()
      const [by_name, by_id] = await Promise.all([
        fetchJSON(`/app/snomed/medicinal-product-options?${new URLSearchParams({ name: 'Product containing only amoxicillin' })}`),
        fetchJSON('/app/snomed/medicinal-product-options?snomed_concept_id=774586009'),
      ])
      assertEquals(by_name, by_id)
      assert(by_name.options.length > 5)
      assertMatches(
        by_name.options.find((option: { clinical_drug: { snomed_concept_id: string } }) => option.clinical_drug.snomed_concept_id === '374646004'),
        {
          medicinal_product_form: { name: 'Product containing only amoxicillin in oral dose form', category: 'medicinal product form' },
          form: { name: 'Tablet', category: 'basic dose form' },
          route: { name: 'Oral', category: 'intended site' },
          ingredients: [{ name: 'Amoxicillin', strength: { value: 500, units: 'mg' } }],
          dosage_units: 'tablet',
          per: null,
        },
      )
    })

    itParallel('gives only the options of the brand picked', async () => {
      const { fetchJSON } = await nurse()
      const brand = await db.selectFrom('medications').where('trade_name', '=', 'ADCO-AMOXYCILLIN 125 mg/5 ml').select('id').executeTakeFirstOrThrow()
      const { options } = await fetchJSON(
        `/app/snomed/medicinal-product-options?${new URLSearchParams({ name: 'Product containing only amoxicillin', medication_id: brand.id })}`,
      )
      assertMatches(options, [{
        form: { name: 'Suspension' },
        route: { name: 'Oral' },
        ingredients: [{ name: 'Amoxicillin', strength: { value: 25, units: 'mg' } }],
        dosage_units: 'mL',
        per: { type: 'amount', amount: { value: 1, units: 'mL' } },
      }])
    })

    itParallel('responds 400 without a medicinal product', async () => {
      const { fetch } = await nurse()
      const response = await fetch('/app/snomed/medicinal-product-options', { headers: { Accept: 'application/json' } })
      await response.body?.cancel()
      assertEquals(response.status, 400)
    })
  })
})
