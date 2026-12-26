import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../db/db.ts'
import { addTestEmployee } from '../_helpers/employees.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { createTestOrganization } from 'test/_helpers/organizations.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_medications } from '../../db/models/patient_medications.ts'
import { parseExpressionExpectingAtom } from '../../shared/s_expression.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import assertLength from '../../util/assertLength.ts'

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

describeParallel('db/models/patient_medications.ts', () => {
  afterAll(() => db.destroy())

  itParallel('reads a clinical drug in full from SNOMED', async () => {
    const medication = await readBack(
      '(taking_medication (medication (snomed_concept ' +
        '"Product containing precisely amoxicillin 25 milligram/1 milliliter conventional release oral suspension" "clinical drug")) ' +
        '(schedule (dosage 10 "mL") (frequency qd)))',
    )
    assertEquals(medication.lines, { title: 'Amoxicillin', detail: '25 mg/mL conventional release oral suspension', schedule: '10 mL every day' })
    assertEquals([medication.in_full.basic_dose_form, medication.in_full.intended_site], ['Suspension', 'Oral'])
  })

  itParallel('pairs each strength of a combination with its own ingredient', async () => {
    const medication = await readBack(clinicalDrug(
      'Product containing precisely amoxicillin 200 milligram and clavulanic acid (as clavulanate potassium) 28.5 milligram/1 each conventional release oral tablet',
    ))
    assertEquals(medication.lines.title, 'Amoxicillin + clavulanic acid')
    assertEquals(medication.lines.detail, 'Amoxicillin 200 mg + clavulanic acid 28.5 mg conventional release oral tablet')
    assertEquals(medication.in_full.per, null)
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
    assertEquals(medication.in_full.per, { type: 'time', time: { value: 24, units: 'hour' } })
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
    assertEquals(medication.lines, { title: 'Cetirizine', detail: null, schedule: null })
  })
})
