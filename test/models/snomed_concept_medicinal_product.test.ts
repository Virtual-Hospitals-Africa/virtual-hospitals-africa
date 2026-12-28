import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import db from '../../db/db.ts'
import { snomed_concept_medicinal_product } from '../../db/models/snomed_concept_medicinal_product.ts'
import { snomed_concept_medicinal_product_options } from '../../db/models/snomed_concept_medicinal_product_options.ts'
import type { Lang } from '../../shared/s_expression_schemas.ts'
import { assertMatches } from '../../util/assertMatches.ts'

type MedicationCategory = Lang['medication']['snomed_concept']['category']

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

  describeParallel('detailsOf', () => {
    itParallel('gives a clinical drug as its own only option, without a brand', async () => {
      const name = 'Product containing precisely cetirizine hydrochloride 10 milligram/1 each conventional release oral tablet'
      const { options, brand } = await snomed_concept_medicinal_product.detailsOf(db, {
        snomed_concept: { atom: 'snomed_concept', name, category: 'clinical drug' },
        medication_id: null,
      })
      assertEquals(options.map((option) => option.clinical_drug?.name), [name])
      assertEquals(brand, null)
    })

    itParallel('gives the brand in full, wherever it is available', async () => {
      // Registered as NORVASC only in Zimbabwe
      const [norvasc] = await searchBrands('norvasc', { all_countries: true })
      const { brand, options } = await snomed_concept_medicinal_product.detailsOf(db, {
        snomed_concept: { atom: 'snomed_concept', name: 'Product containing only amlodipine', category: 'medicinal product' },
        medication_id: norvasc.medication_id,
      })
      assertEquals(brand, norvasc)
      assert(norvasc.clinical_drug_id)
      assertEquals(options.map((option) => option.clinical_drug?.snomed_concept_id), [norvasc.clinical_drug_id])
    })

    itParallel('gives the strengths only brands are registered in among those of the medicinal product, as a search does', async () => {
      const name = 'Product containing only clobazam'
      const [{ options }, { results }] = await Promise.all([
        snomed_concept_medicinal_product.detailsOf(db, {
          snomed_concept: { atom: 'snomed_concept', name, category: 'medicinal product' },
          medication_id: null,
        }),
        snomed_concept_medicinal_product.search(db, { search: 'clobazam' }),
      ])
      const tablets = options.map(({ clinical_drug, form, ingredients }) => [!!clinical_drug, form?.name, ingredients[0].strength])
      assertEquals(tablets.filter(([, form]) => form === 'Tablet'), [
        [true, 'Tablet', { value: 10, units: 'mg' }],
        // CLOBAZAM 20 ADCO, CLOZURB 20 mg and URLOSAM 20, once
        [false, 'Tablet', { value: 20, units: 'mg' }],
      ])
      assertEquals(results.find((result) => result.snomed_concept.name === name)?.options, options)
    })

    itParallel('rejects a brand there is no record of', async () => {
      await assertRejects(
        () =>
          snomed_concept_medicinal_product.detailsOf(db, {
            snomed_concept: { atom: 'snomed_concept', name: 'Product containing only amlodipine', category: 'medicinal product' },
            medication_id: '00000000-0000-1000-8000-00000000dead',
          }),
        Error,
        'No medication',
      )
    })
  })

  describeParallel('productOf', () => {
    const productOf = (name: string, category: MedicationCategory, medication_id: string | null = null) =>
      snomed_concept_medicinal_product.productOf(db, { snomed_concept: { atom: 'snomed_concept', name, category }, medication_id })

    itParallel('gives the medicinal product a clinical drug is of as a search does, with all it comes in', async () => {
      const name = 'Product containing precisely cetirizine hydrochloride 10 milligram/1 each conventional release oral tablet'
      const { product, details } = await productOf(name, 'clinical drug')
      const [found] = await searchAll('cetirizine')
      assertEquals(product, found)
      assertEquals(details.options.map((option) => option.clinical_drug?.name), [name])
      assertEquals(details.brand, null)
    })

    itParallel('gives a medicinal product as itself', async () => {
      const { product, details } = await productOf('Product containing only theophylline', 'medicinal product')
      assertEquals(product.name, 'Theophylline')
      assertEquals(details, { options: product.options, brand: null })
    })

    itParallel('gives the narrowest of several, as aminophylline is also theophylline', async () => {
      const { product } = await productOf(
        'Product containing precisely aminophylline 100 milligram/1 each conventional release oral tablet',
        'clinical drug',
      )
      assertEquals(product.name, 'Aminophylline')
    })

    itParallel('gives the medicinal product a brand is sold as, though it is a clinical drug of another', async () => {
      const zineryt = await db.selectFrom('medications')
        .innerJoin('snomed_inferred_canonical_name_and_category as product', 'product.id', 'medications.snomed_concept_id')
        .innerJoin('snomed_inferred_canonical_name_and_category as drug', 'drug.id', 'medications.clinical_drug_id')
        .where('medications.trade_name', '=', 'ZINERYT')
        .select(['medications.id', 'product.name as product_name', 'drug.name as drug_name'])
        .executeTakeFirstOrThrow()
      const { product, details } = await productOf(zineryt.drug_name, 'clinical drug', zineryt.id)
      assertEquals(product.snomed_concept.name, zineryt.product_name)
      assertEquals([product.type, product.brand], ['medicinal product', null])
      assertEquals(details.brand?.name, 'ZINERYT')
      assertEquals(details.options.map((option) => option.clinical_drug?.name), [zineryt.drug_name])
    })
  })

  describeParallel('search', () => {
    itParallel('finds medicinal products by active ingredient, single ingredient products first, named by their ingredients', async () => {
      const results = await searchAll('cetirizine')
      const [first] = results
      assertEquals(first, {
        type: 'medicinal product',
        id: ONLY_CETIRIZINE,
        name: 'Cetirizine',
        snomed_concept: { snomed_concept_id: ONLY_CETIRIZINE, name: 'Product containing only cetirizine', category: 'medicinal product' },
        options: await snomed_concept_medicinal_product_options.findAll(db, { medicinal_product_id: ONLY_CETIRIZINE }),
        brand: null,
      })
      assert(first.options.length > 1)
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

    itParallel('gives a brand only the clinical drug it was found to be, or all of its medicinal product when it was found to be none', async () => {
      const [matched] = await searchAll('betaclav 375')
      assertEquals(matched.options.map((option) => option.clinical_drug?.snomed_concept_id), [matched.brand?.clinical_drug_id])

      const [unmatched] = await searchAll('zolpidem 5 mg camox')
      assertMatches(unmatched, { type: 'brand', brand: { name: 'ZOLPIDEM 5 MG CAMOX', clinical_drug_id: null } })
      assertEquals(
        unmatched.options,
        await snomed_concept_medicinal_product_options.findAll(db, { medicinal_product_id: unmatched.snomed_concept.snomed_concept_id }),
      )
      assert(unmatched.options.length > 1)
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

    itParallel('rejects a search too short to be meaningful', async () => {
      await assertRejects(() => snomed_concept_medicinal_product.search(db, { search: 'a' }))
    })
  })
})
