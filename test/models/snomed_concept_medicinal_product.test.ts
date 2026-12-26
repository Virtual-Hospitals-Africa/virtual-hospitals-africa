import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import db from '../../db/db.ts'
import { snomed_concept_medicinal_product } from '../../db/models/snomed_concept_medicinal_product.ts'
import { assertMatches } from '../../util/assertMatches.ts'

const ONLY_CETIRIZINE = '775140005'
const ONLY_AMOXICILLIN = '774586009'

async function searchAll(search: string, opts: { all_countries?: boolean } = {}) {
  const { results } = await snomed_concept_medicinal_product.search(db, { search, ...opts }, { rows_per_page: 200 })
  const ids = results.map((result) => result.id)
  assertEquals(ids.length, new Set(ids).size, 'Each result is expected once')
  return results
}

// The brands among the results
async function searchBrands(search: string, opts: { all_countries?: boolean } = {}) {
  const results = await searchAll(search, opts)
  return results.flatMap((result) => result.type === 'brand' ? [result.brand] : [])
}

describeParallel('db/models/snomed_concept_medicinal_product.ts', () => {
  afterAll(() => db.destroy())

  describeParallel('search', () => {
    itParallel('finds medicinal products by active ingredient, single ingredient products first, named by their ingredients', async () => {
      const results = await searchAll('cetirizine')
      const [first] = results
      assertEquals(first, {
        type: 'medicinal product',
        id: ONLY_CETIRIZINE,
        name: 'Cetirizine',
        snomed_concept: { snomed_concept_id: ONLY_CETIRIZINE, name: 'Product containing only cetirizine', category: 'medicinal product' },
      })
      assert(results.some((result) => result.name === 'Cetirizine + pseudoephedrine'))
      assert(results.every((result) => result.snomed_concept.name.startsWith('Product containing only ')))
    })

    itParallel('matches on the start of an ingredient name', async () => {
      const [first] = await searchAll('amoxi')
      assertMatches(first, { type: 'medicinal product', id: ONLY_AMOXICILLIN, name: 'Amoxicillin' })
    })

    itParallel('gives no brands when an ingredient matched', async () => {
      // Allopurinol has a brand CAMOX ALLOPURINOL 100
      const results = await searchAll('amox')
      assert(results.some((result) => result.id === ONLY_AMOXICILLIN))
      assert(results.every((result) => result.type === 'medicinal product'))
      assert(!results.some((result) => result.name.startsWith('Allopurinol')))
    })

    itParallel('gives the brand, not its medicinal product, when only a brand matched', async () => {
      const results = await searchAll('zyrtec')
      const [first] = results
      assertMatches(first, {
        type: 'brand',
        name: 'Cetirizine sold as ZYRTEC TABLET 10 mg',
        snomed_concept: { snomed_concept_id: ONLY_CETIRIZINE, name: 'Product containing only cetirizine', category: 'medicinal product' },
        brand: { name: 'ZYRTEC TABLET 10 mg', detail: 'Cetirizine hydrochloride 10 mg tablet' },
      })
      assert(results.every((result) => result.type === 'brand' && result.id === result.brand.medication_id))
    })

    itParallel('gives brands with a word starting with the search before ingredients that only resemble it', async () => {
      // Camostat resembles camox
      const results = await searchAll('camox')
      const camostat = results.findIndex((result) => result.name === 'Camostat')
      const brands = results.slice(0, camostat)
      assert(brands.length)
      assert(brands.every((result) => result.type === 'brand' && result.brand.name.includes('CAMOX')))
    })

    itParallel('gives only brands with a word starting with the search when there are any', async () => {
      // Metoclopramide has a brand BETACLOPRAMIDE
      const brands = await searchBrands('betaclav')
      assert(brands.some((brand) => brand.name === 'BETACLAV 375'))
      assert(brands.every((brand) => brand.name.startsWith('BETACLAV')))
    })

    itParallel('falls back to brands resembling the search when nothing else matches', async () => {
      const brands = await searchBrands('panadoo')
      assert(brands.some((brand) => brand.name.startsWith('PANADO')))
    })

    itParallel('finds the medicine, not its brands, when its name is followed by a strength', async () => {
      const results = await searchAll('amoxicillin 500')
      const amoxicillin = results.filter((result) => result.snomed_concept.snomed_concept_id === ONLY_AMOXICILLIN)
      assertEquals(amoxicillin.map((result) => result.type), ['medicinal product'])
    })

    itParallel('ignores punctuation in a brand name', async () => {
      const brands = await searchBrands('adco amoxycillin')
      assert(brands.length)
      assert(brands.every((brand) => brand.name.startsWith('ADCO-AMOXYCILLIN')))
    })

    itParallel('pages through brands', async () => {
      const all = await searchAll('panado')
      const pages = await Promise.all([1, 2].map((page) => snomed_concept_medicinal_product.search(db, { search: 'panado' }, { page, rows_per_page: 5 })))
      assertEquals(pages.flatMap(({ results }) => results), all.slice(0, 10))
    })

    itParallel('gives a brand once for each strength and form it is registered in, telling them apart', async () => {
      // NORVASC is registered in Zimbabwe twice, in 5 mg and 10 mg tablets
      const brands = await searchBrands('norvasc', { all_countries: true })
      const details = brands.filter((brand) => brand.name === 'NORVASC').map((brand) => brand.detail)
      assertEquals(new Set(details), new Set(['Amlodipine 10 mg tablet', 'Amlodipine 5 mg tablet']))
      assertEquals(details.length, 2)
    })

    itParallel('gives a concentration per milliliter', async () => {
      const brands = await searchBrands('ADCO-AMOXYCILLIN')
      const suspension = brands.find((brand) => brand.name === 'ADCO-AMOXYCILLIN 125 mg/5 ml')
      assertEquals(suspension?.detail, 'Amoxicillin 25 mg/mL suspension')
    })

    itParallel("gives each ingredient's strength beside it", async () => {
      const brands = await searchBrands('ADIPEN SF')
      const suspension = brands.find((brand) => brand.name === 'ADIPEN SF')
      assertEquals(suspension?.detail, 'Amoxicillin 50 mg + clavulanic acid 12.5 mg per mL suspension')
    })

    itParallel('names just the medicinal product and form when an ingredient has no strength', async () => {
      const brands = await searchBrands('CIDABAX SF')
      const suspension = brands.find((brand) => brand.name === '* CIDABAX SF')
      assertEquals(suspension?.detail, 'Amoxicillin + clavulanic acid suspension')
    })

    itParallel('rejects a search too short to be meaningful', async () => {
      await assertRejects(() => snomed_concept_medicinal_product.search(db, { search: 'a' }))
    })
  })
})
