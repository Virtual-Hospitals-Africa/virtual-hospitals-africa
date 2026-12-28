import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import type { MedicinalProductBrand } from '../../types.ts'
import db from '../../db/db.ts'
import { snomed_concept_medicinal_product_brands } from '../../db/models/snomed_concept_medicinal_product_brands.ts'
import { addTestEmployee } from '../_helpers/employees.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { createTestOrganization } from 'test/_helpers/organizations.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_medications } from '../../db/models/patient_medications.ts'
import { parseExpressionExpectingAtom } from '../../shared/s_expression.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import assertLength from '../../util/assertLength.ts'
import { logReadableJson } from '../../util/humanReadableJson.ts'

const CETIRIZINE = '(snomed_concept "Product containing only cetirizine" "medicinal product")'

// The one medication a new patient takes, read back
async function readBack(taking_medication: string) {
  const clinic = await createTestOrganization(db)
  const nurse = await addTestEmployee(db, { role: 'nurse', organization_id: clinic.id })
  const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(
    db,
    nurse.organization_id,
    { employment_id: nurse.employee_id },
  )
  await patient_findings.insertTakingMedication(db, {
    patient_id: encounter.patient.id,
    patient_encounter_id: encounter.patient_encounter_id,
    patient_encounter_employee_id: encounter.employee.patient_encounter_employee_id,
    employment_id: nurse.employee_id,
    patient_age_determination: 'adult',
    procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.brief_history.snomed_concept_id },
    taking_medication: parseExpressionExpectingAtom(taking_medication, 'taking_medication'),
  })
  const medications = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id: encounter.patient.id })
  assertLength(medications, 1)
  return medications[0]
}

function clinicalDrug(name: string) {
  return `(taking_medication (medication (snomed_concept "${name}" "clinical drug")))`
}

async function brandNamed(name: string, medicinal_product_name: string): Promise<MedicinalProductBrand> {
  const brands = await snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name })
  const brand = brands.find((candidate) => candidate.name === name)
  assert(brand, `${name} is a brand of ${medicinal_product_name}`)
  return brand
}

function ofBrand({ medication_id }: MedicinalProductBrand, medicinal_product_name: string, recorded = '') {
  return `
    (taking_medication
      (medication (snomed_concept "${medicinal_product_name}" "medicinal product") ${recorded} (medication_id "${medication_id}")))
  `
}

describeParallel('db/models/patient_medications.ts', () => {
  afterAll(() => db.destroy())

  itParallel('reads a clinical drug in full from SNOMED', async () => {
    const medication = await readBack(
      '(taking_medication (medication (snomed_concept ' +
        '"Product containing precisely amoxicillin 25 milligram/1 milliliter conventional release oral suspension" "clinical drug")) ' +
        '(schedule (dosage 10 "mL") (frequency qd)))',
    )
    assertEquals(medication.lines, {
      title: 'Amoxicillin',
      detail: '25 mg/mL conventional release oral suspension',
      schedule: ['10 mL = 250 mg', 'Every day'],
    })
    assertEquals([medication.in_full.basic_dose_form, medication.in_full.intended_site], ['Suspension', 'Oral'])
  })

  itParallel('pairs each strength of a combination with its own ingredient', async () => {
    const medication = await readBack(clinicalDrug(
      'Product containing precisely amoxicillin 200 milligram and clavulanic acid (as clavulanate potassium) 28.5 milligram/1 each conventional release oral tablet',
    ))
    assertEquals(medication.lines.title, 'Amoxicillin + clavulanic acid')
    assertEquals(medication.lines.detail, 'Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet')
    assertEquals(medication.in_full.doses?.per, null)
  })

  itParallel('names the ingredients of a combination in the order its name does', async () => {
    const tablet = await readBack(clinicalDrug(
      'Product containing precisely artemether 20 milligram and lumefantrine 120 milligram/1 each conventional release oral tablet',
    ))
    assertEquals(tablet.lines.title, 'Artemether + lumefantrine')
    assertEquals(tablet.lines.detail, 'Artemether 20 mg + lumefantrine 120 mg conventional release oral tablet')

    const medicinal_product = await readBack(
      '(taking_medication (medication (snomed_concept "Product containing only artemether and lumefantrine" "medicinal product")))',
    )
    assertEquals(medicinal_product.lines.title, 'Artemether + lumefantrine')
  })

  itParallel('gives a patch its release rate', async () => {
    const medication = await readBack(clinicalDrug('Product containing precisely estradiol 100 microgram/24 hour prolonged-release transdermal patch'))
    assertEquals(medication.in_full.doses?.per, { type: 'time', time: { value: 24, units: 'hour' } })
    assertEquals(medication.lines.detail, '100 mcg/24 h prolonged-release transdermal patch')
  })

  itParallel('reads a drug whose dose form is for more than one site, as ear and eye drops are', async () => {
    const medication = await readBack(clinicalDrug(
      'Product containing precisely chloramphenicol 10 milligram/1 milliliter and dexamethasone sodium phosphate 1 milligram/1 milliliter conventional release ear and eye drops',
    ))
    assertEquals(medication.lines.title, 'Chloramphenicol + dexamethasone sodium phosphate')
    assertEquals(medication.in_full.intended_site, null)
  })

  itParallel("takes a medicinal product form's route from its dose form", async () => {
    const medication = await readBack(
      '(taking_medication (medication (snomed_concept "Product containing only amoxicillin in oral dose form" "medicinal product form")))',
    )
    assertEquals(medication.in_full.form, 'oral')
    assertEquals(medication.in_full.intended_site, 'Oral')
    assertEquals(medication.in_full.basic_dose_form, null)
  })

  itParallel('uses what was recorded of a medicinal product', async () => {
    const medication = await readBack(
      `(taking_medication (medication ${CETIRIZINE} ` +
        '(form (snomed_concept "Tablet" "basic dose form")) ' +
        '(route (snomed_concept "Oral" "intended site")) ' +
        '(strength (snomed_concept "Cetirizine hydrochloride" "substance") 10 "mg")))',
    )
    assertEquals(medication.lines.title, 'Cetirizine hydrochloride')
    assertEquals(medication.lines.detail, '10 mg tablet')
    assertEquals([medication.in_full.basic_dose_form, medication.in_full.intended_site], ['Tablet', 'Oral'])
  })

  itParallel('is just its name when only the medicinal product is known', async () => {
    const medication = await readBack(`(taking_medication (medication ${CETIRIZINE}))`)
    assertEquals(medication.lines, { title: 'Cetirizine', detail: null, schedule: [] })
    assertEquals([medication.displays.full, medication.displays.finding], ['Cetirizine', 'Cetirizine'])
  })

  itParallel('reads in one line as it does in a list', async () => {
    const medication = await readBack(clinicalDrug(
      'Product containing precisely amoxicillin 25 milligram/1 milliliter conventional release oral suspension',
    ))
    const one_line = 'Amoxicillin 25 mg/mL conventional release oral suspension'
    assertEquals([medication.displays.full, medication.displays.finding], [one_line, one_line])
  })

  describeParallel('of a medicinal product some brands of which are in strengths SNOMED does not have', () => {
    // The only tablet SNOMED has is of 10 mg
    const CLOBAZAM = '(snomed_concept "Product containing only clobazam" "medicinal product")'

    itParallel('may be recorded in one of those, without its brand', async () => {
      const medication = await readBack(
        `(taking_medication (medication ${CLOBAZAM} (strength (snomed_concept "Clobazam" "substance") 20 "mg")) (schedule (dosage 1 "tablet")))`,
      )
      assertEquals(medication.taking_medication.medication.doses, {
        type: 'single',
        strengths: [{ value: 20, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Clobazam', category: 'substance' } }],
        per: null,
      })
      assertEquals(medication.lines, { title: 'Clobazam', detail: '20 mg tablet', schedule: ['1 tablet'] })
    })

    itParallel('is not taken to be in the only strength SNOMED has when none is said', async () => {
      const medication = await readBack(`(taking_medication (medication ${CLOBAZAM} (form (snomed_concept "Tablet" "basic dose form"))))`)
      assertEquals(medication.lines, { title: 'Clobazam', detail: 'tablet', schedule: [] })
    })
  })

  describeParallel('a brand', () => {
    itParallel('reads as the clinical drug it was found to be, even recorded only as its medicinal product', async () => {
      const product = 'Product containing only amoxicillin and clavulanic acid'
      const brand = await brandNamed('BETACLAV 375', product)
      const medication = await readBack(ofBrand(brand, product))
      assertEquals(medication.brand, brand)
      assertEquals(medication.in_full.brand, brand)
      assertEquals(medication.lines, {
        title: 'Amoxicillin + clavulanic acid (BETACLAV 375)',
        detail: 'Amoxicillin 250 mg + clavulanic acid 125 mg conventional release oral tablet',
        schedule: [],
      })
    })

    itParallel('not found to be a clinical drug reads by the form and strength it is registered in, recording that strength', async () => {
      const product = 'Product containing only zolpidem'
      const brand = await brandNamed('ZOLPIDEM 5 MG CAMOX', product)
      assertEquals(brand.clinical_drug_id, null)
      const medication = await readBack(ofBrand(
        brand,
        product,
        '(form (snomed_concept "Tablet" "basic dose form")) (strength (snomed_concept "Zolpidem tartrate" "substance") 10 "mg")',
      ))
      assertEquals(medication.lines, { title: 'Zolpidem (ZOLPIDEM 5 MG CAMOX)', detail: '5 mg tablet', schedule: [] })
      const { form, route, doses } = medication.taking_medication.medication
      assertEquals({ form, route, doses }, { form: null, route: null, doses: brand.doses })
    })

    itParallel('SNOMED has no such strength of is recorded with what that strength is per', async () => {
      const product = 'Product containing only clonazepam'
      const brand = await brandNamed('RIVOTRIL 2,5 mg/ml DROPS', product)
      assertEquals(brand.clinical_drug_id, null)
      const medication = await readBack(ofBrand(brand, product))
      assertEquals(medication.taking_medication.medication.doses, {
        type: 'single',
        strengths: [{ value: 2.5, units: 'mg', ingredient: { atom: 'snomed_concept', name: 'Clonazepam', category: 'substance' } }],
        per: { type: 'amount', amount: { value: 1, units: 'mL' } },
      })
      assertEquals(medication.lines.detail, '2.5 mg/mL drops')
    })

    describeParallel('that is a pack', () => {
      const APREPITANT = 'Product containing only aprepitant'
      const takingPack = (medication_id: string, schedules: string) => `
        (taking_medication
          (medication (snomed_concept "${APREPITANT}" "medicinal product")
            (dose "125 mg capsule" (strength (snomed_concept "Aprepitant" "substance") 125 "mg"))
            (dose "80 mg capsule" (strength (snomed_concept "Aprepitant" "substance") 80 "mg"))
            (medication_id "${medication_id}"))
          ${schedules})
      `
      const capsuleOf = (value: number) => ({
        description: `${value} mg capsule`,
        strengths: [{ value, units: 'mg', ingredient: { atom: 'snomed_concept' as const, name: 'Aprepitant', category: 'substance' as const } }],
      })

      itParallel('records which dose each schedule is of, with its strength, reading them back in order', async () => {
        const pack = await brandNamed('GOMESIS COMBI PACK CAPSULES', APREPITANT)
        const medication = await readBack(takingPack(
          pack.medication_id,
          `(schedule (dose "125 mg capsule") (dosage 1 "capsule") (duration 1 "day"))
           (schedule (dose "80 mg capsule") (dosage 1 "capsule") (frequency od) (duration 2 "day"))`,
        ))
        logReadableJson({ medication })
        assertEquals(medication.brand, pack)
        assertEquals(medication.taking_medication.medication.doses, {
          type: 'multi',
          per: null,
          doses: [capsuleOf(125), capsuleOf(80)],
        })
        assertEquals(medication.taking_medication.schedules.map(({ dose_description }) => dose_description), ['125 mg capsule', '80 mg capsule'])
        assertEquals(medication.lines, {
          title: 'Aprepitant (GOMESIS COMBI PACK CAPSULES)',
          detail: '125 mg capsule, 80 mg capsule',
          schedule: ['125 mg capsule: 1 capsule for 1 day', 'Then 80 mg capsule: 1 capsule once a day for 2 days'],
        })
      })

      itParallel('records only the doses that are taken, a dose taken twice being one', async () => {
        const pack = await brandNamed('GOMESIS COMBI PACK CAPSULES', APREPITANT)
        const medication = await readBack(takingPack(
          pack.medication_id,
          '(schedule (dose "80 mg capsule") (dosage 1 "capsule")) (schedule (dose "80 mg capsule") (dosage 2 "capsule"))',
        ))
        assertEquals(medication.taking_medication.medication.doses, { type: 'multi', per: null, doses: [capsuleOf(80)] })
        assertEquals(medication.taking_medication.schedules.map(({ dosage }) => dosage?.value), [1, 2])
      })

      itParallel('cannot be taken in a dose the brand does not have', async () => {
        const [pack, single] = await Promise.all([
          brandNamed('GOMESIS COMBI PACK CAPSULES', APREPITANT),
          brandNamed('ZOLPIDEM 5 MG CAMOX', 'Product containing only zolpidem'),
        ])
        const ofDose = (medication_id: string, product: string, substance: string) => `
          (taking_medication
            (medication (snomed_concept "${product}" "medicinal product")
              (dose "Pink tablet" (strength (snomed_concept "${substance}" "substance") 5 "mg"))
              (medication_id "${medication_id}"))
            (schedule (dose "Pink tablet") (frequency od)))
        `
        await assertRejects(() => readBack(ofDose(pack.medication_id, APREPITANT, 'Aprepitant')), Error, 'has no dose Pink tablet')
        await assertRejects(
          () => readBack(ofDose(single.medication_id, 'Product containing only zolpidem', 'Zolpidem')),
          Error,
          'has no dose Pink tablet',
        )
        // Nor is it left unsaid which it is
        await assertRejects(() => readBack(ofBrand(pack, APREPITANT).replace(/\)\)\s*$/, ') (schedule (frequency od)))')), Error, 'has no dose')
      })
    })

    itParallel('is not another form of its product, though that comes in no other', async () => {
      const product = 'Product containing only benzydamine'
      const medication = await readBack(ofBrand(await brandNamed('ANDOLEX ANALGESIC LOZENGES', product), product))
      assertEquals(medication.in_full.form, 'lozenge')
      assertEquals(medication.in_full.basic_dose_form, 'lozenge')
    })
  })
})
