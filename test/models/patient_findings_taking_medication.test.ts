import { describeParallel, itParallel } from 'test/_helpers/testParallel.ts'
import { afterAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { assertRejects } from 'std/assert/assert_rejects.ts'
import db from '../../db/db.ts'
import { addTestEmployee } from '../_helpers/employees.ts'
import { insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest } from '../_helpers/workflows.ts'
import { createTestOrganization } from 'test/_helpers/organizations.ts'
import { patient_findings } from '../../db/models/patient_findings.ts'
import { patient_medications } from '../../db/models/patient_medications.ts'
import { snomed_concept_medicinal_product_brands } from '../../db/models/snomed_concept_medicinal_product_brands.ts'
import { snomed_concept_medicinal_product_options } from '../../db/models/snomed_concept_medicinal_product_options.ts'
import { satisfyingSExpression } from '../../db/models/s_expression.ts'
import { normalForm, parseExpressionExpectingAtom } from '../../shared/s_expression.ts'
import { markAltered } from '../../db/models/patient_records_base.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'
import generateUUID from '../../util/uuid.ts'
import { PRESCRIPTION_FREQUENCY_CONCEPTS } from '../../shared/medications.ts'

const DIABETES = '(clinical_finding (snomed_concept "Diabetes mellitus" "disorder"))'
const NO_ASTHMA = '(clinical_finding (snomed_concept "Asthma" "disorder") (snomed_concept "No" "qualifier value"))'
const CETIRIZINE = '(snomed_concept "Product containing only cetirizine" "medicinal product")'
const METFORMIN = '(snomed_concept "Product containing only metformin" "medicinal product")'
const JUST_CETIRIZINE = `(taking_medication (medication ${CETIRIZINE}))`
const FULL_CETIRIZINE = `
  (taking_medication
    (medication ${CETIRIZINE}
      (form (snomed_concept "Tablet" "basic dose form"))
      (route (snomed_concept "Oral" "intended site"))
      (strength (snomed_concept "Cetirizine hydrochloride" "substance") 10 "mg"))
    (schedule (dosage 1 "tablet") (frequency od) (duration 5 "day") (start "2026-11-01"))
    (notes "Taken at night, says \\"it helps\\""))
`
const TAPERING_CETIRIZINE = `
  (taking_medication
    (medication ${CETIRIZINE})
    (schedule (dosage 2 "tablet") (duration 3 "day"))
    (schedule (dosage 1 "tablet") (frequency od)))
`
const CETIRIZINE_ORAL_TABLET = `
  (taking_medication
    (medication
      (snomed_concept "Product containing precisely cetirizine hydrochloride 10 milligram/1 each conventional release oral tablet" "clinical drug")))
`
const METFORMIN_FOR_DIABETES = `(taking_medication (medication ${METFORMIN}) (taken_for (snomed_concept "Diabetes mellitus" "disorder")))`
const AMOXICILLIN_CLAVULANIC_ACID = `
  (taking_medication
    (medication
      (snomed_concept "Product containing only amoxicillin and clavulanic acid" "medicinal product")
      (strength (snomed_concept "Amoxicillin" "substance") 80 "mg")
      (strength (snomed_concept "Clavulanic acid" "substance") 11.4 "mg")
      (per 1 "mL")))
`
// Comes only as an oral tablet, in 2.5 mg and 5 mg
const LEVAMLODIPINE = '(snomed_concept "Product containing only levamlodipine" "medicinal product")'
const HYDROCORTISONE = '(snomed_concept "Product containing only hydrocortisone" "medicinal product")'
const TABLET = '(form (snomed_concept "Tablet" "basic dose form"))'
const CREAM = '(form (snomed_concept "Cream" "basic dose form"))'

async function newPatient() {
  const clinic = await createTestOrganization(db)
  const nurse = await addTestEmployee(db, { role: 'nurse', organization_id: clinic.id })
  const encounter = await insertPatientSeekingTreatmentWithEmployeeAndCompleteRegistrationForTest(
    db,
    nurse.organization_id,
    { employment_id: nurse.employee_id },
  )
  const common = {
    patient_id: encounter.patient.id,
    patient_encounter_id: encounter.patient_encounter_id,
    patient_encounter_employee_id: encounter.employee.patient_encounter_employee_id,
    employment_id: nurse.employee_id,
    patient_age_determination: 'adult' as const,
  }
  const insertMany = (findings: string[]) =>
    patient_findings.insertMany(db, {
      ...common,
      procedure: {
        create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.brief_history.snomed_concept_id,
      },
      findings,
    })
  return { nurse, common, insertMany }
}

// A patient on record as having diabetes and not having asthma
async function setup() {
  const patient = await newPatient()
  const { findings, procedure_id } = await patient.insertMany([DIABETES, NO_ASTHMA])
  const diabetes = findings.find((finding) => finding.existence === 'Yes')
  assert(diabetes)
  const insertTakingMedication = (taking_medication: string, given: { id?: string; taken_for_record_id?: string } = {}) =>
    patient_findings.insertTakingMedication(db, {
      ...patient.common,
      procedure: { procedure_id },
      taking_medication: { ...parseTakingMedication(taking_medication), ...given },
    })
  return {
    ...patient,
    ...patient.common,
    procedure_id,
    diabetes_id: diabetes.id,
    finding_ids: findings.map((finding) => finding.id),
    insertTakingMedication,
  }
}

function parseTakingMedication(s_expression: string) {
  return parseExpressionExpectingAtom(s_expression, 'taking_medication')
}

describeParallel('db/models/patient_findings.ts taking_medication', () => {
  afterAll(() => db.destroy())

  itParallel('inserts a medication that is only a medicinal product, taken for nothing in particular', async () => {
    const { nurse, patient_id, insertTakingMedication } = await setup()
    const { records: [{ id, existence }] } = await insertTakingMedication(JUST_CETIRIZINE)
    assertEquals(existence, 'Yes')

    const medications = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medications.length, 1)
    const [medication] = medications
    assertEquals(medication.id, id)
    assertEquals(medication.s_expression, JUST_CETIRIZINE)
    assertEquals(medication.taking_medication, parseTakingMedication(JUST_CETIRIZINE))
    assertEquals(medication.lines, { title: 'Cetirizine', detail: null, schedule: [] })
    assertEquals(medication.brand, null)
    assertEquals(medication.taken_for_record_id, null)
  })

  itParallel('says who recorded it and under which procedure, for the record popover', async () => {
    const { nurse, patient_id, procedure_id, insertTakingMedication } = await setup()
    await insertTakingMedication(JUST_CETIRIZINE)
    const [medication] = await patient_medications.findAll(db, { patient_id, health_worker_id: nurse.id })
    assertEquals(medication.type, 'finding')
    assertEquals(medication.provider.is_me, true)
    assertEquals(medication.provider.name, nurse.name)
    assertEquals(medication.as_part_of_procedure?.id, procedure_id)
  })

  itParallel('round trips the medication, its schedule and the notes', async () => {
    const { nurse, patient_encounter_id, insertTakingMedication } = await setup()
    await insertTakingMedication(FULL_CETIRIZINE)

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_encounter_id })
    // Cetirizine only comes to be taken orally, so the route is not recorded
    assertEquals(medication.s_expression, normalForm(FULL_CETIRIZINE.replace('(route (snomed_concept "Oral" "intended site"))', '')))
    assertEquals(medication.in_full.intended_site, 'Oral')
    assertEquals(medication.lines, { title: 'Cetirizine hydrochloride', detail: '10 mg tablet', schedule: ['1 tablet once a day for 5 days'] })
  })

  itParallel('keeps several schedules, each in one piece and in order', async () => {
    const { nurse, patient_encounter_id, insertTakingMedication } = await setup()
    await insertTakingMedication(TAPERING_CETIRIZINE)

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_encounter_id })
    assertEquals(medication.s_expression, normalForm(TAPERING_CETIRIZINE))
    assertEquals(medication.lines.schedule, ['2 tablets for 3 days', 'Then 1 tablet once a day'])
  })

  itParallel('keeps every frequency as a concept that is in SNOMED under that name', async () => {
    const concepts = Object.values(PRESCRIPTION_FREQUENCY_CONCEPTS)
    const found = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', 'in', concepts.map((concept) => concept.id))
      .select(['id', 'name', 'category'])
      .execute()
    const by_id = new Map(found.map(({ id, name, category }) => [id, { id, name, category }]))
    for (const { id, name, category } of concepts) {
      assertEquals(by_id.get(id), { id, name, category })
    }
  })

  itParallel('reads back each frequency as it was given', async () => {
    const { nurse, patient_encounter_id, insertTakingMedication } = await setup()
    for (const frequency of ['bd', 'q8h', 'qmane', 'prn']) {
      await insertTakingMedication(`(taking_medication (medication ${CETIRIZINE}) (schedule (frequency ${frequency})))`)
    }
    await insertTakingMedication(`(taking_medication (medication ${CETIRIZINE}) (schedule (frequency am)) (schedule (frequency qn)))`)

    const medications = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_encounter_id })
    assertEquals(
      medications.flatMap((medication) => medication.taking_medication.schedules.map((schedule) => schedule.frequency)).sort(),
      ['am', 'bd', 'prn', 'q8h', 'qmane', 'qn'],
    )
  })

  itParallel('round trips a frequency of every so many units, kept as a measurement of the Frequency', async () => {
    const { nurse, patient_encounter_id, insertTakingMedication } = await setup()
    const every_8_hours = `(taking_medication (medication ${CETIRIZINE}) (schedule (dosage 1 "tablet") (frequency (every 8 "hour"))))`
    await insertTakingMedication(every_8_hours)

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_encounter_id })
    assertEquals(medication.s_expression, every_8_hours)
    assertEquals(medication.lines.schedule, ['1 tablet every 8 hours'])

    const frequency = await db.selectFrom('patient_records_aggregated')
      .where('patient_encounter_id', '=', patient_encounter_id)
      .where('specific_snomed_concept_name', '=', 'Frequency')
      .select(['root_snomed_concept_name', 'value'])
      .executeTakeFirstOrThrow()
    assertEquals(frequency, { root_snomed_concept_name: 'Attribute', value: { type: 'measurement', value: '8', units: 'hour' } })
  })

  itParallel('records each schedule as a Dosage qualifying the medication, itself qualified by what else was said of it', async () => {
    const { patient_encounter_id, insertTakingMedication } = await setup()
    const { records: [{ id }] } = await insertTakingMedication(
      `(taking_medication
        (medication ${CETIRIZINE})
        (schedule (dosage 2 "tablet") (duration 3 "day") (start "2026-11-01"))
        (schedule (frequency od)))`,
    )

    const qualifying = (record_id: string) =>
      db.selectFrom('patient_record_qualifiers')
        .innerJoin('patient_records_aggregated', 'patient_records_aggregated.id', 'patient_record_qualifiers.id')
        .where('patient_record_qualifiers.qualifies_record_id', '=', record_id)
        .where('patient_records_aggregated.patient_encounter_id', '=', patient_encounter_id)

    const schedules = await qualifying(id)
      .orderBy('patient_records_aggregated.created_at', 'asc')
      .select([
        'patient_records_aggregated.id',
        'patient_records_aggregated.root_snomed_concept_name',
        'patient_records_aggregated.specific_snomed_concept_name',
        'patient_records_aggregated.value',
      ])
      .execute()
    assertEquals(schedules.map(({ id: _id, ...schedule }) => schedule), [
      { root_snomed_concept_name: 'Attribute', specific_snomed_concept_name: 'Dosage', value: { type: 'measurement', value: '2', units: 'tablet' } },
      // No amount was given, so there is only what qualifies it
      { root_snomed_concept_name: 'Attribute', specific_snomed_concept_name: 'Dosage', value: null },
    ])

    // The second is taken after the first, which follows nothing
    const follows = await db.selectFrom('patient_record_relations')
      .innerJoin('patient_records_aggregated', 'patient_records_aggregated.id', 'patient_record_relations.id')
      .where('patient_record_relations.source_id', 'in', schedules.map((schedule) => schedule.id))
      .select([
        'patient_record_relations.source_id',
        'patient_record_relations.destination_id',
        'patient_records_aggregated.root_snomed_concept_name',
        'patient_records_aggregated.specific_snomed_concept_name',
      ])
      .execute()
    assertEquals(follows, [{
      source_id: schedules[1].id,
      destination_id: schedules[0].id,
      root_snomed_concept_name: 'Relationship',
      specific_snomed_concept_name: 'Temporally follows',
    }])

    const parts = (schedule_id: string) =>
      qualifying(schedule_id)
        .orderBy('patient_records_aggregated.created_at', 'asc')
        .select([
          'patient_records_aggregated.root_snomed_concept_name',
          'patient_records_aggregated.specific_snomed_concept_name',
          'patient_records_aggregated.value',
        ])
        .execute()
    const [first, second] = schedules
    const [duration, start, ...no_more] = await parts(first.id)
    assertEquals(duration, {
      root_snomed_concept_name: 'Attribute',
      specific_snomed_concept_name: 'Duration',
      value: { type: 'measurement', value: '3', units: 'day' },
    })
    assertEquals([start.root_snomed_concept_name, start.specific_snomed_concept_name], ['Event', 'Date treatment started'])
    assert(start.value && typeof start.value === 'object' && 'datetime' in start.value && typeof start.value.datetime === 'string')
    assertEquals(new Date(start.value.datetime).toISOString(), '2026-11-01T00:00:00.000Z')
    assertEquals(no_more, [])

    const [{ value: frequency, ...frequency_record }, ...nothing_else] = await parts(second.id)
    assertEquals(frequency_record, { root_snomed_concept_name: 'Attribute', specific_snomed_concept_name: 'Frequency' })
    assert(frequency && typeof frequency === 'object' && 'name' in frequency)
    assertEquals([frequency.type, frequency.name, frequency.category], ['snomed_concept', 'Once daily', 'qualifier value'])
    assertEquals(nothing_else, [])
  })

  itParallel('no longer says a schedule once that schedule is altered, keeping the others', async () => {
    const { nurse, patient_id, patient_encounter_id, procedure_id, insertTakingMedication } = await setup()
    const { records: [{ id }] } = await insertTakingMedication(
      `(taking_medication
        (medication ${CETIRIZINE})
        (schedule (dosage 3 "tablet") (duration 2 "day") (frequency od))
        (schedule (dosage 2 "tablet") (duration 3 "day") (frequency od))
        (schedule (dosage 1 "tablet") (duration 3 "day") (frequency od))
      )`,
    )

    // The one in the middle, which the last follows
    const middle_schedule = await db.selectFrom('patient_record_qualifiers')
      .innerJoin('patient_measurements', 'patient_measurements.id', 'patient_record_qualifiers.id')
      .where('patient_record_qualifiers.qualifies_record_id', '=', id)
      .where('patient_measurements.value', '=', '2')
      .select('patient_record_qualifiers.id')
      .executeTakeFirstOrThrow()

    await markAltered(db, {
      patient_id,
      patient_encounter_id,
      employment_id: nurse.employee_id,
      procedure_id,
      altered_record_ids: [middle_schedule.id],
    })

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medication.id, id)
    assertEquals(medication.lines.schedule, ['3 tablets once a day for 2 days', 'Then 1 tablet once a day for 3 days'])
  })

  itParallel('keeps each strength with its ingredient, in order, and what they are per', async () => {
    const { nurse, patient_encounter_id, insertTakingMedication } = await setup()
    await insertTakingMedication(AMOXICILLIN_CLAVULANIC_ACID)
    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_encounter_id })
    assertEquals(medication.s_expression, normalForm(AMOXICILLIN_CLAVULANIC_ACID))
    const { doses } = medication.taking_medication.medication
    assert(doses?.type === 'single')
    assertEquals(doses.strengths.map(({ ingredient }) => ingredient.name), ['Amoxicillin', 'Clavulanic acid'])
    assertEquals(doses.per, { type: 'amount', amount: { value: 1, units: 'mL' } })
    assertEquals(medication.lines.title, 'Amoxicillin + clavulanic acid')
    // Only the suspension comes in these strengths
    assertEquals(medication.lines.detail, 'Amoxicillin 80 mg + clavulanic acid 11.4 mg per mL conventional release oral suspension')
  })

  itParallel('does not record a form or route the medication already says, but reads them back in full', async () => {
    const { nurse, patient_encounter_id, insertTakingMedication } = await setup()
    await insertTakingMedication(
      `(taking_medication (medication ${LEVAMLODIPINE} ${TABLET} (route (snomed_concept "Oral" "intended site"))) (schedule (dosage 1 "tablet")))`,
    )

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_encounter_id })
    assertEquals(medication.s_expression, `(taking_medication (medication ${LEVAMLODIPINE}) (schedule (dosage 1 "tablet")))`)
    assertEquals(medication.lines, { title: 'Levamlodipine', detail: 'conventional release oral tablet', schedule: ['1 tablet'] })
    assertEquals([medication.in_full.basic_dose_form, medication.in_full.intended_site], ['Tablet', 'Oral'])
  })

  itParallel('cannot be of a form, route or strength the medication does not come in', async () => {
    const { nurse, patient_id, insertTakingMedication } = await setup()
    for (
      const medication of [
        `${LEVAMLODIPINE} ${CREAM}`,
        `${LEVAMLODIPINE} (route (snomed_concept "Parenteral" "intended site"))`,
        `${CETIRIZINE} (strength (snomed_concept "Cetirizine hydrochloride" "substance") 999 "mg")`,
        // A clinical drug says its own form
        `(snomed_concept "Product containing precisely cetirizine hydrochloride 10 milligram/1 each conventional release oral tablet" "clinical drug") ${CREAM}`,
      ]
    ) {
      await assertRejects(() => insertTakingMedication(`(taking_medication (medication ${medication}))`), Error, 'does not come as')
    }
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id }), [])
  })

  itParallel('is used only by a route its dose form is for, though that is for several', async () => {
    const { nurse, patient_id, insertTakingMedication } = await setup()
    const drops =
      'Product containing precisely chloramphenicol 10 milligram/1 milliliter and dexamethasone sodium phosphate 1 milligram/1 milliliter conventional release ear and eye drops'
    const usedBy = (route: string) =>
      insertTakingMedication(`
        (taking_medication
          (medication
            (snomed_concept "${drops}" "clinical drug")
            (route (snomed_concept "${route}" "intended site"))))
      `)
    for (const route of ['Oral', 'Parenteral']) {
      await assertRejects(() => usedBy(route), Error, 'does not come as')
    }
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id }), [])

    await usedBy('Ocular')
    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medication.in_full.intended_site, 'Ocular')
  })

  itParallel('cannot be a brand of another medication, or of another clinical drug than its own', async () => {
    const { nurse, patient_id, insertTakingMedication } = await setup()
    const product = 'Product containing only amoxicillin and clavulanic acid'
    const brands = await snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name: product })
    const betaclav = brands.find((brand) => brand.name === 'BETACLAV 375')
    assert(betaclav?.clinical_drug_id)
    const [own_clinical_drug, clinical_drugs] = await Promise.all([
      snomed_concept_medicinal_product_options.getById(db, betaclav.clinical_drug_id),
      snomed_concept_medicinal_product_options.findAll(db, { medicinal_product_name: product }),
    ])
    const other = clinical_drugs.find((option) => option.clinical_drug.snomed_concept_id !== betaclav.clinical_drug_id)
    assert(other)

    const sold_as_betaclav = (snomed_concept: string) => `(taking_medication (medication ${snomed_concept} (medication_id "${betaclav.medication_id}")))`
    for (const snomed_concept of [CETIRIZINE, `(snomed_concept "${other.clinical_drug.name}" "clinical drug")`]) {
      await assertRejects(() => insertTakingMedication(sold_as_betaclav(snomed_concept)), Error, 'BETACLAV 375 is not a brand of')
    }
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id }), [])

    await insertTakingMedication(sold_as_betaclav(`(snomed_concept "${own_clinical_drug.clinical_drug.name}" "clinical drug")`))
    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medication.brand, betaclav)
  })

  itParallel('is dosed only in units that what is known of it allows', async () => {
    const { nurse, patient_id, insertTakingMedication } = await setup()
    const dosed = (medication: string, units: string) =>
      insertTakingMedication(`(taking_medication (medication ${medication}) (schedule (dosage 1 "${units}")))`)

    // A cream comes measured in either
    await dosed(`${HYDROCORTISONE} ${CREAM}`, 'g')
    await dosed(`${HYDROCORTISONE} ${CREAM}`, 'mL')
    // Cetirizine is also a solution, unless said to be a tablet
    await dosed(CETIRIZINE, 'mL')

    await assertRejects(() => dosed(`${HYDROCORTISONE} ${CREAM}`, 'tablet'), Error, 'not tablet')
    await assertRejects(() => dosed(`${CETIRIZINE} ${TABLET}`, 'mL'), Error, 'is dosed in tablet, not mL')
    await assertRejects(() => dosed(CETIRIZINE, 'dose'), Error, 'not dose')
    assertEquals((await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })).length, 3)
  })

  itParallel('is dosed in the container of its brand or mL, when that is known to hold a certain volume', async () => {
    const { nurse, patient_id, insertTakingMedication } = await setup()
    const dosedAs = async (name: string, product: string) => {
      const medicinal_product_name = `Product containing only ${product}`
      const brands = await snomed_concept_medicinal_product_brands.findAll(db, { medicinal_product_name })
      const brand = brands.find((candidate) => candidate.name === name)
      assert(brand, `${name} is a brand of ${product}`)
      return (units: string) =>
        insertTakingMedication(
          `(taking_medication
            (medication (snomed_concept "${medicinal_product_name}" "medicinal product") (medication_id "${brand.medication_id}"))
            (schedule (dosage 2 "${units}")))`,
        )
    }
    const [per_ml, per_vial, unmatched, of_unknown_volume] = await Promise.all([
      dosedAs('ACCORD IRINOTECAN 100', 'irinotecan'),
      dosedAs('ALKOXIME 1,5 g', 'cefuroxime'),
      dosedAs('MIDAZOLAM 50 mg/10 ml PHARMC', 'midazolam'),
      dosedAs('ABITREXATE 5g', 'methotrexate'),
    ])

    await per_ml('vial')
    await per_ml('mL')
    await per_vial('vial')
    await per_vial('mL')
    await unmatched('ampule')
    await unmatched('mL')
    await of_unknown_volume('vial')

    await assertRejects(() => per_ml('ampule'), Error, 'is dosed in vial or mL, not ampule')
    await assertRejects(() => per_vial('g'), Error, 'is dosed in vial or mL, not g')
    await assertRejects(() => unmatched('vial'), Error, 'is dosed in ampule or mL, not vial')
    await assertRejects(() => of_unknown_volume('mL'), Error, 'is dosed in vial, not mL')

    const medications = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medications.map(({ lines, taking_medication }) => [lines.schedule, ...taking_medication.schedules.map(({ dosage }) => dosage)]), [
      [['2 vials (10 mL) = 200 mg'], { value: 2, units: 'vial' }],
      [['2 mL = 40 mg'], { value: 2, units: 'mL' }],
      [['2 vials (40 mL) = 3 g'], { value: 2, units: 'vial' }],
      [['2 mL'], { value: 2, units: 'mL' }],
      [['2 ampules (20 mL) = 100 mg'], { value: 2, units: 'ampule' }],
      [['2 mL = 10 mg'], { value: 2, units: 'mL' }],
      // Its strength is per vial, whatever volume that holds
      [['2 vials = 10 g'], { value: 2, units: 'vial' }],
    ])
  })

  itParallel('relates a medication to the record of the condition it is taken for', async () => {
    const { nurse, patient_id, diabetes_id, insertTakingMedication } = await setup()
    await insertTakingMedication(METFORMIN_FOR_DIABETES)

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medication.taken_for_record_id, diabetes_id)
    assertEquals(medication.s_expression, METFORMIN_FOR_DIABETES)
  })

  itParallel('relates a medication to the record of the condition the page names, rather than the most recent', async () => {
    const { nurse, patient_id, diabetes_id, insertTakingMedication, insertMany } = await setup()
    const { findings: [later_diabetes] } = await insertMany([DIABETES])

    await insertTakingMedication(METFORMIN_FOR_DIABETES, { taken_for_record_id: diabetes_id })
    await insertTakingMedication(METFORMIN_FOR_DIABETES)

    const medications = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medications.map((medication) => medication.taken_for_record_id), [diabetes_id, later_diabetes.id])
  })

  itParallel('cannot be taken for a record of another patient, or a record of another condition', async () => {
    const [{ nurse, patient_id, diabetes_id, finding_ids, insertTakingMedication }, other] = await Promise.all([setup(), setup()])
    const no_asthma_id = finding_ids.find((id) => id !== diabetes_id)

    for (const taken_for_record_id of [other.diabetes_id, no_asthma_id]) {
      await assertRejects(
        () => insertTakingMedication(METFORMIN_FOR_DIABETES, { taken_for_record_id }),
        Error,
        'The patient has no record of Diabetes mellitus',
      )
    }
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id }), [])
  })

  itParallel('cannot name the record of a condition without saying what it is taken for', async () => {
    const { nurse, patient_id, diabetes_id, insertTakingMedication } = await setup()
    await assertRejects(
      () => insertTakingMedication(JUST_CETIRIZINE, { taken_for_record_id: diabetes_id }),
      Error,
      'without saying what the medication is taken for',
    )
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id }), [])
  })

  itParallel('creates the procedure it is recorded under when given one to create', async () => {
    const { nurse, common } = await newPatient()
    const { procedure_id, records: [{ id }] } = await patient_findings.insertTakingMedication(db, {
      ...common,
      procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.brief_history.snomed_concept_id },
      taking_medication: JUST_CETIRIZINE,
    })

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id: common.patient_id })
    assertEquals(medication.id, id)
    assertEquals(medication.as_part_of_procedure?.id, procedure_id)
  })

  itParallel('is not inserted by insertMany, as a node or an s-expression', async () => {
    const { common, insertMany } = await newPatient()
    await assertRejects(() => insertMany([DIABETES, JUST_CETIRIZINE]), Error, 'does not insert medications the patient takes')
    await assertRejects(
      () =>
        patient_findings.insertMany(db, {
          ...common,
          procedure: { create_with_specific_snomed_concept_id: WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.brief_history.snomed_concept_id },
          // deno-lint-ignore no-explicit-any
          findings: [parseTakingMedication(JUST_CETIRIZINE) as any],
        }),
      Error,
      'does not insert medications the patient takes',
    )
    // Nothing went in before it was refused
    assertEquals(await patient_findings.findAll(db, { patient_id: common.patient_id, include_negative: true }), [])
  })

  itParallel('cannot be taken for a condition the patient is not on record as having', async () => {
    const [{ nurse, patient_id, insertTakingMedication }, other] = await Promise.all([setup(), setup()])

    // Recorded as not having asthma
    await assertRejects(
      () => insertTakingMedication(`(taking_medication (medication ${CETIRIZINE}) (taken_for (snomed_concept "Asthma" "disorder")))`),
      Error,
      'The patient has no record of Asthma',
    )
    // Never asked about epilepsy
    await assertRejects(
      () => insertTakingMedication(`(taking_medication (medication ${CETIRIZINE}) (taken_for (snomed_concept "Epilepsy" "disorder")))`),
      Error,
      'The patient has no record of Epilepsy',
    )
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id }), [])
    assertEquals(await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id: other.patient_id }), [])
  })

  itParallel('no longer says what it is taken for once that record is altered, but stays a medication', async () => {
    const { nurse, patient_id, patient_encounter_id, procedure_id, diabetes_id, insertTakingMedication } = await setup()
    await insertTakingMedication(METFORMIN_FOR_DIABETES)

    await markAltered(db, {
      patient_id,
      patient_encounter_id,
      employment_id: nurse.employee_id,
      procedure_id,
      altered_record_ids: [diabetes_id],
    })

    const [medication] = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medication.taken_for_record_id, null)
    assertEquals(medication.s_expression, `(taking_medication (medication ${METFORMIN}))`)
  })

  itParallel('is not returned by patient_findings.findAll, though it is a finding', async () => {
    const { patient_id, patient_encounter_id, finding_ids, insertTakingMedication } = await setup()
    await insertTakingMedication(FULL_CETIRIZINE)

    const findings = await patient_findings.findAll(db, { patient_id, patient_encounter_id, include_negative: true })
    assertEquals(new Set(findings.map((finding) => finding.id)), new Set(finding_ids))
  })

  itParallel('is no longer returned once altered', async () => {
    const { nurse, patient_id, patient_encounter_id, procedure_id, insertTakingMedication } = await setup()
    const [kept, altered] = await Promise.all(
      [generateUUID(), generateUUID()].map((id) => insertTakingMedication(JUST_CETIRIZINE, { id })),
    )

    await markAltered(db, {
      patient_id,
      patient_encounter_id,
      employment_id: nurse.employee_id,
      procedure_id,
      altered_record_ids: [altered.records[0].id],
    })

    const medications = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id })
    assertEquals(medications.map((medication) => medication.id), [kept.records[0].id])
    const every_medication = await patient_medications.findAll(db, { health_worker_id: nurse.id, patient_id, include_invalid: true })
    assertEquals(every_medication.length, 2)
  })

  itParallel('satisfies a rule asking about that medication, or a less specific one', async () => {
    const { patient_id, insertTakingMedication } = await setup()
    const { records: [{ id }] } = await insertTakingMedication(CETIRIZINE_ORAL_TABLET)

    assertEquals(await satisfyingSExpression(db, { patient_id, s_expression: CETIRIZINE_ORAL_TABLET }), { satisfies: true, record_ids: [id] })
    // A clinical drug of cetirizine is cetirizine, whatever the schedule asked about
    assertEquals(
      await satisfyingSExpression(db, { patient_id, s_expression: `(taking_medication (medication ${CETIRIZINE}) (schedule (duration 1 "week")))` }),
      { satisfies: true, record_ids: [id] },
    )
    assertEquals(
      await satisfyingSExpression(db, { patient_id, s_expression: `(taking_medication (medication ${METFORMIN}))` }),
      { satisfies: false, record_ids: [] },
    )
  })
})
