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

  itParallel('gives the form and strengths a brand is registered in', async () => {
    const [amoxicillin, co_amoxyclav] = await Promise.all([
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_id: ONLY_AMOXICILLIN }),
      snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: 'Product containing only amoxicillin and clavulanic acid' }),
    ])
    const registered = (brands: typeof amoxicillin, name: string) => {
      const brand = brands.find((candidate) => candidate.name === name)
      assert(brand)
      const { detail, form, doses, dosage_units } = brand
      return { detail, form, doses, dosage_units }
    }
    const substance = (name: string) => ({ atom: 'snomed_concept' as const, name, category: 'substance' as const })
    assertEquals(registered(amoxicillin, 'ADCO-AMOXYCILLIN 125 mg/5 ml'), {
      detail: 'Amoxicillin 25 mg/mL suspension',
      form: 'suspension',
      doses: {
        type: 'single',
        strengths: [{ value: 25, units: 'mg', ingredient: substance('Amoxicillin') }],
        per: { type: 'amount', amount: { value: 1, units: 'mL' } },
      },
      dosage_units: 'mL',
    })
    assertEquals(registered(co_amoxyclav, 'BETACLAV 375'), {
      detail: 'Amoxicillin 250 mg + clavulanic acid 125 mg tablet',
      form: 'tablet',
      doses: {
        type: 'single',
        strengths: [
          { value: 250, units: 'mg', ingredient: substance('Amoxicillin') },
          { value: 125, units: 'mg', ingredient: substance('Clavulanic acid') },
        ],
        per: null,
      },
      dosage_units: 'tablet',
    })
  })

  describeParallel('a pack', () => {
    const packNamed = async (name: string, medicinal_product_name: string) => {
      const brands = await snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name })
      const pack = brands.find((brand) => brand.name === name)
      assert(pack, `${name} is a brand of ${medicinal_product_name}`)
      assert(pack.doses.type === 'multi')
      return { ...pack, doses: pack.doses }
    }

    itParallel('gives the strengths of each of its doses, in the order they are taken', async () => {
      const pack = await packNamed('GOMESIS COMBI PACK CAPSULES', 'Product containing only aprepitant')
      const ingredient = { atom: 'snomed_concept', name: 'Aprepitant', category: 'substance' } as const
      assertEquals(pack.doses, {
        type: 'multi',
        per: null,
        doses: [
          { description: '125 mg capsule', detail: '125 mg capsule', strengths: [{ value: 125, units: 'mg', ingredient }] },
          { description: '80 mg capsule', detail: '80 mg capsule', strengths: [{ value: 80, units: 'mg', ingredient }] },
        ],
      })
      assertEquals([pack.detail, pack.form, pack.dosage_units, pack.clinical_drug_id, pack.container], [
        '125 mg capsule, 80 mg capsule',
        'capsule',
        'capsule',
        null,
        null,
      ])
    })

    itParallel('tells its doses apart by color where they are, saying the strengths of each', async () => {
      const pack = await packNamed('TRIPHASIL', 'Product containing only ethinylestradiol and levonorgestrel')
      assertEquals(pack.doses.doses.map(({ description }) => description), ['Brown tablet', 'White tablet', 'Yellow tablet'])
      assertEquals(pack.doses.doses.map(({ detail }) => detail), [
        'Brown tablet (ethinylestradiol 30 mcg + levonorgestrel 50 mcg)',
        'White tablet (ethinylestradiol 40 mcg + levonorgestrel 75 mcg)',
        'Yellow tablet (ethinylestradiol 30 mcg + levonorgestrel 125 mcg)',
      ])
      assertEquals(
        pack.detail,
        'Brown tablet (ethinylestradiol 30 mcg + levonorgestrel 50 mcg), ' +
          'white tablet (ethinylestradiol 40 mcg + levonorgestrel 75 mcg), ' +
          'yellow tablet (ethinylestradiol 30 mcg + levonorgestrel 125 mcg)',
      )
    })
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

  describeParallel('container', () => {
    const vial = (value: number) => ({ units: 'vial', volume: { value, units: 'mL' } })
    const containerOf = async (name: string, product: string) => {
      const brands = await snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: `Product containing only ${product}` })
      const brand = brands.find((candidate) => candidate.name === name)
      assert(brand, `${name} is a brand of ${product}`)
      return brand.container
    }

    itParallel('is what a brand is supplied in with the volume it holds, whether its strength is per mL or per container', async () => {
      assertEquals(await containerOf('ACCORD IRINOTECAN 100', 'irinotecan'), vial(5))
      assertEquals(await containerOf('ALKOXIME 1,5 g', 'cefuroxime'), vial(20))
      assertEquals(await containerOf('MIDAZOLAM 50 mg/10 ml PHARMC', 'midazolam'), { units: 'ampule', volume: { value: 10, units: 'mL' } })
      assertEquals(await containerOf('POLYGAM 1 g', 'normal human immunoglobulin'), { units: 'bottle', volume: { value: 50, units: 'mL' } })
    })

    itParallel('is null when its volume is not stated, or when the volume stated is only what the strength is for', async () => {
      assertEquals(await containerOf('ABITREXATE 5g', 'methotrexate'), null)
      // 125 mg for each 5 mL of the suspension, however much of it there is
      assertEquals(await containerOf('ADCO-AMOXYCILLIN 125 mg/5 ml', 'amoxicillin'), null)
    })

    // Registers ACCORD IRINOTECAN 100 again under another name, once for each of the doses given, and rolls that back
    async function containersRegistered(name: string, registrations: { value: number; units: string | null; description: string }[][]) {
      const trx = await db.startTransaction().execute()
      try {
        const { id, created_at: _created_at, updated_at: _updated_at, form_route: _form_route, ...irinotecan } = await trx.selectFrom('medications')
          .where('trade_name', '=', 'ACCORD IRINOTECAN 100')
          .selectAll()
          .executeTakeFirstOrThrow()
        const ingredients = await trx.selectFrom('medication_ingredients')
          .innerJoin('medication_doses', 'medication_doses.id', 'medication_ingredients.medication_dose_id')
          .where('medication_doses.medication_id', '=', id)
          .selectAll('medication_ingredients')
          .execute()
        await Promise.all(registrations.map(async (doses) => {
          const medication = await trx.insertInto('medications').values({ ...irinotecan, trade_name: name }).returning('id').executeTakeFirstOrThrow()
          await Promise.all(doses.map(async (dose, order) => {
            const consumable = await trx.insertInto('consumables').values({ name }).returning('id').executeTakeFirstOrThrow()
            await trx.insertInto('medication_doses').values({ ...dose, order, id: consumable.id, medication_id: medication.id }).execute()
            await trx.insertInto('medication_ingredients')
              .values(ingredients.map(({ id: _id, ...ingredient }) => ({ ...ingredient, medication_dose_id: consumable.id })))
              .execute()
          }))
        }))
        const brands = await snomed_concept_medicinal_product_brands.findAll(trx, {
          medicinal_product_name: 'Product containing only irinotecan',
          all_countries: true,
        })
        return brands.filter((brand) => brand.name === name).map((brand) => brand.container).sort((a, b) => (a?.volume.value ?? 0) - (b?.volume.value ?? 0))
      } finally {
        await trx.rollback().execute()
      }
    }

    itParallel('tells apart registrations otherwise alike', async () => {
      const registered = (value: number) => [{ value, units: 'ML', description: 'VIAL' }]
      assertEquals(await containersRegistered('TWO SIZES', [registered(5), registered(15), registered(5)]), [vial(5), vial(15)])
    })

    itParallel('is null when there are several kinds of dose', async () => {
      const five_ml_vial = { value: 5, units: 'ML', description: 'VIAL' }
      const five_ml_ampoule = { value: 5, units: 'ML', description: 'AMPOULE' }
      assertEquals(await containersRegistered('OF TWO KINDS', [[five_ml_vial, five_ml_ampoule]]), [null])
    })
  })
})
