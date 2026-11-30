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

describeParallel('db/models/snomed_concept_medicinal_product.ts', () => {
  afterAll(() => db.destroy())

  describeParallel('search', () => {
    itParallel('finds medicinal products by active ingredient, single ingredient products first, named by their ingredients', async () => {
      const { results } = await snomed_concept_medicinal_product.search(db, { search: 'cetirizine' }, { rows_per_page: 50 })
      const [first] = results
      assertMatches(first, {
        id: ONLY_CETIRIZINE,
        name: 'Product containing only cetirizine',
        display: 'Cetirizine',
        ingredients: [{ name: 'Cetirizine', category: 'substance' }],
      })
      assert(results.some((result) => result.display === 'Cetirizine + pseudoephedrine'))
      assert(results.every((result) => result.name.startsWith('Product containing only ')))
      const ids = results.map((result) => result.id)
      assertEquals(ids.length, new Set(ids).size, 'Each medicinal product is expected once')
    })

    itParallel('matches on the start of an ingredient name', async () => {
      const { results } = await snomed_concept_medicinal_product.search(db, { search: 'amoxi' })
      const [first] = results
      assertMatches(first, { id: ONLY_AMOXICILLIN, display: 'Amoxicillin' })
    })

    itParallel('lists all the brands of a product when the medicine itself matched', async () => {
      const { results } = await snomed_concept_medicinal_product.search(db, { search: 'cetirizine' }, { rows_per_page: 200 })
      const cetirizine = results.find((result) => result.id === ONLY_CETIRIZINE)
      assert(cetirizine?.brands.length, 'Expected at least one brand of cetirizine')
      for (const brand of cetirizine.brands) {
        assert(brand.medication_id)
        assert(brand.name)
      }
      const brand_names = cetirizine.brands.map((brand) => brand.name)
      assertEquals(brand_names.length, new Set(brand_names).size, 'Each trade name is expected once')
    })

    itParallel('returns the medicinal product, with only the matching brands, when only a brand matched', async () => {
      const { results } = await snomed_concept_medicinal_product.search(db, { search: 'zyrtec' })
      const [first] = results
      assertMatches(first, { id: ONLY_CETIRIZINE, name: 'Product containing only cetirizine', display: 'Cetirizine' })
      assert(first.brands.length, 'Expected the Zyrtec brand')
      for (const brand of first.brands) {
        assert(brand.name.toLowerCase().includes('zyrtec'), `Expected only Zyrtec brands, got ${brand.name}`)
      }
      const ids = results.map((result) => result.id)
      assertEquals(ids.length, new Set(ids).size, 'Each medicinal product is expected once')
    })

    itParallel('finds a product once even when its medicine and a brand both match', async () => {
      const { results } = await snomed_concept_medicinal_product.search(db, { search: 'cetirizine' }, { rows_per_page: 200 })
      assertEquals(results.filter((result) => result.id === ONLY_CETIRIZINE).length, 1)
    })

    itParallel('rejects a search too short to be meaningful', async () => {
      await assertRejects(() => snomed_concept_medicinal_product.search(db, { search: 'a' }))
    })
  })
})
