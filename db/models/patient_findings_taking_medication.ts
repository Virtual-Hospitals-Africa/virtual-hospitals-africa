import { Expression, RawBuilder, sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import type { InsertRows, TrxOrDbOrQueryCreator } from '../../types.ts'
import generateUUID from '../../util/uuid.ts'
import { assertOr400 } from '../../util/assertOr.ts'
import { asText, blankSelection, jsonArrayFrom, jsonBuildNullableObject, jsonObjectFrom } from '../helpers.ts'
import {
  ATTRIBUTE,
  DATE_TREATMENT_STARTED,
  DOSAGE,
  DUE_TO,
  DURATION,
  EVENT,
  FREQUENCY,
  HAS_MANUFACTURED_DOSE_FORM,
  HAS_STRENGTH,
  RELATIONSHIP,
  ROUTE_OF_ADMINISTRATION,
  TAKING_MEDICATION,
  TEMPORALLY_FOLLOWS,
} from '../../shared/snomed_concepts.ts'
import { Lang, MedicationMeasurement } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { asMedicationCategory, MedicationDisplay, medicationDisplay, MedicationScheduleRow, schedulesFromRows } from '../../shared/medications.ts'

/*
  A (taking_medication ...) is a finding: the patient told us they take a medication. It is a
  patient_records row (root "Taking medication", specific = the medication's concept) that is

    - a patient_findings row, because it was reported to us
    - a patient_medications row, with the manufactured (brand) medication when one was picked

  When the patient said what they take it for, it is also the source of a "Due to"
  patient_record_relations row whose destination is the record of that condition. Form, route and
  strengths are attribute records qualifying it, written only when given; notes go in
  patient_records.notes.

  Each way they take it (a schedule) is a "Dosage" attribute record qualifying it too, whose
  measurement is the amount taken each time. What else was said of that schedule qualifies the
  Dosage record in turn, so the parts of one schedule stay together:

    - "Frequency", an attribute whose value is the concept ("Once daily")
    - "Duration", an attribute with a measurement (5 "day")
    - "Date treatment started", an event

  Schedules are taken one after another, as with a tapering dose. Each after the first is the
  source of a "Temporally follows" patient_record_relations row whose destination is the schedule
  before it, and shared/medications.ts schedulesFromRows reads them back in that order.
  patient_findings.insertTakingMedication and
  patient_findings.findAllTakingMedication are the way in and out.
*/

// A medication the patient told us they are taking, read back as the node it was inserted as
export type RenderedTakingMedication = {
  id: string
  patient_id: string
  patient_encounter_id: string
  created_at: Date
  taking_medication: Lang['taking_medication']
  // The node in normal form
  s_expression: string
  display: MedicationDisplay
  // The trade name of the manufactured medication, when one was picked
  brand_name: string | null
  // The record of the condition the patient takes it for, when they said and it still stands
  taken_for_record_id: string | null
}

export type TakingMedicationSearch = {
  patient_id?: string
  patient_encounter_id?: string
  include_invalid?: boolean
}

// The records qualifying the schedule schedule_id as the given attribute: its frequency, say
function schedulePart(trx: TrxOrDbOrQueryCreator, schedule_id: Expression<string>, attribute: { id: string }) {
  return trx.selectFrom('patient_record_qualifiers as part_links')
    .innerJoin('patient_records as part_records', 'part_records.id', 'part_links.id')
    .where('part_links.qualifies_record_id', '=', schedule_id)
    .where('part_records.specific_snomed_concept_id', '=', attribute.id)
}

/*
  Every schedule of the medication record_id as a MedicationScheduleRow, each with the schedule it
  follows. Those no longer on record are among them, marked, as the ones after them are still
  placed by them: schedulesFromRows puts the rows in order and leaves those out.
*/
export function medicationSchedules(trx: TrxOrDbOrQueryCreator, record_id: Expression<string>): RawBuilder<MedicationScheduleRow[]> {
  return jsonArrayFrom(
    trx.selectFrom('patient_record_qualifiers as schedule_links')
      .innerJoin('patient_records as schedule_records', 'schedule_records.id', 'schedule_links.id')
      .leftJoin('patient_records_still_valid as schedules_still_valid', 'schedules_still_valid.id', 'schedule_links.id')
      .leftJoin('patient_measurements as dosages', 'dosages.id', 'schedule_links.id')
      .where('schedule_links.qualifies_record_id', '=', record_id)
      .where('schedule_records.specific_snomed_concept_id', '=', DOSAGE.id)
      // Schedules that follow no other, or the same one, are in the order they were given
      .orderBy('schedule_records.created_at', 'asc')
      .select((eb_schedule) => {
        const schedule_id = eb_schedule.ref('schedule_links.id')
        return [
          'schedule_links.id',
          eb_schedule('schedules_still_valid.id', 'is not', null).as('still_valid'),
          eb_schedule.selectFrom('patient_record_relations as follows')
            .innerJoin('patient_records as follows_records', 'follows_records.id', 'follows.id')
            .innerJoin('patient_records_still_valid as follows_still_valid', 'follows_still_valid.id', 'follows.id')
            .whereRef('follows.source_id', '=', 'schedule_links.id')
            .where('follows_records.specific_snomed_concept_id', '=', TEMPORALLY_FOLLOWS.id)
            .select('follows.destination_id')
            .limit(1)
            .as('follows_id'),
          jsonBuildNullableObject(eb_schedule.ref('dosages.id'), {
            value: eb_schedule.ref('dosages.value'),
            units: eb_schedule.ref('dosages.units'),
          }).as('dosage'),
          jsonObjectFrom(
            schedulePart(trx, schedule_id, FREQUENCY)
              .innerJoin('snomed_inferred_canonical_name_and_category as frequency', 'frequency.id', 'part_records.value_snomed_concept_id')
              .select(['frequency.name', 'frequency.category']),
          ).as('frequency'),
          jsonObjectFrom(
            schedulePart(trx, schedule_id, DURATION)
              .innerJoin('patient_measurements as durations', 'durations.id', 'part_links.id')
              .select(['durations.value', 'durations.units']),
          ).as('duration'),
          // A start is a date, kept as the event of that day beginning in UTC. Kysely has no builder for AT TIME ZONE.
          schedulePart(trx, schedule_id, DATE_TREATMENT_STARTED)
            .innerJoin('patient_events as starts', 'starts.id', 'part_links.id')
            .select(sql<string>`to_char(${sql.ref('starts.datetime')} at time zone 'UTC', 'YYYY-MM-DD')`.as('start_date'))
            .as('start_date'),
        ]
      }),
  ).$castTo<MedicationScheduleRow[]>()
}

export function takingMedicationsQuery(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, include_invalid }: TakingMedicationSearch,
) {
  return trx.selectFrom('patient_medications')
    .innerJoin('patient_findings as medication_findings', 'medication_findings.id', 'patient_medications.id')
    .innerJoin('patient_records', 'patient_records.id', 'patient_medications.id')
    .innerJoin('patient_records_aggregated as medication_records', 'medication_records.id', 'patient_medications.id')
    .leftJoin('medications', 'medications.id', 'patient_medications.medication_id')
    .$if(
      !include_invalid,
      (qb) => qb.innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_medications.id'),
    )
    .$if(!!patient_id, (qb) => qb.where('patient_records.patient_id', '=', patient_id!))
    .$if(!!patient_encounter_id, (qb) => qb.where('patient_records.patient_encounter_id', '=', patient_encounter_id!))
    .select((eb) => [
      'patient_medications.id',
      'patient_medications.medication_id',
      'medications.trade_name as brand_name',
      'patient_records.notes',
      'patient_records.created_at',
      'patient_records.patient_id',
      'patient_records.patient_encounter_id',
      'medication_records.specific_snomed_concept_name',
      'medication_records.specific_snomed_concept_category',
      // What the patient takes it for, so long as that record still stands
      jsonObjectFrom(
        eb.selectFrom('patient_record_relations')
          .innerJoin(
            'patient_records as relation_records',
            (join) =>
              join.onRef('relation_records.id', '=', 'patient_record_relations.id')
                .on('relation_records.specific_snomed_concept_id', '=', DUE_TO.id),
          )
          .innerJoin('patient_records_still_valid as due_to_valid', 'due_to_valid.id', 'patient_record_relations.destination_id')
          .innerJoin('patient_records_aggregated as due_to_records', 'due_to_records.id', 'patient_record_relations.destination_id')
          .whereRef('patient_record_relations.source_id', '=', 'patient_medications.id')
          .select([
            'due_to_records.id as record_id',
            'due_to_records.specific_snomed_concept_name as name',
            'due_to_records.specific_snomed_concept_category as category',
          ])
          .limit(1),
      ).as('taken_for'),
      jsonArrayFrom(
        eb.selectFrom('patient_record_qualifiers')
          .innerJoin('patient_records_aggregated as attribute_records', 'attribute_records.id', 'patient_record_qualifiers.id')
          .whereRef('patient_record_qualifiers.qualifies_record_id', '=', 'patient_medications.id')
          // Its schedules qualify it too, and are read with what qualifies them, below
          .where('attribute_records.specific_snomed_concept_id', '!=', DOSAGE.id)
          .select((eb_attributes) => [
            asText(eb_attributes, 'attribute_records.specific_snomed_concept_id').as('attribute_snomed_concept_id'),
            'attribute_records.value',
          ])
          // Attributes are written with increasing created_at so that repeated ones (strength) keep their order
          .orderBy('attribute_records.created_at', 'asc'),
      ).as('attributes'),
      medicationSchedules(trx, eb.ref('patient_medications.id')).as('schedules'),
    ])
    .orderBy('patient_records.created_at', 'asc')
    .orderBy('patient_medications.id', 'asc')
}

type TakingMedicationRow = Awaited<ReturnType<ReturnType<typeof takingMedicationsQuery>['executeTakeFirstOrThrow']>>

type AttributeValue =
  | { type: 'snomed_concept'; name: string; category: Lang['snomed_concept']['category'] }
  | { type: 'measurement'; value: string | number; units: string }

function isAttributeValue(value: unknown): value is AttributeValue {
  return !!value && typeof value === 'object' && 'type' in value && (value.type === 'snomed_concept' || value.type === 'measurement')
}

export function asTakingMedication(row: TakingMedicationRow): Lang['taking_medication'] {
  const attributes = row.attributes.map(({ attribute_snomed_concept_id, value }) => {
    assert(isAttributeValue(value), `Unexpected medication attribute value ${JSON.stringify(value)}`)
    return { attribute_snomed_concept_id, value }
  })

  function concept(attribute: { id: string }): Lang['snomed_concept'] | null {
    const found = attributes.find((a) => a.attribute_snomed_concept_id === attribute.id)
    if (!found) return null
    assert(found.value.type === 'snomed_concept')
    return { atom: 'snomed_concept', name: found.value.name, category: found.value.category }
  }

  const strengths = attributes.filter((a) => a.attribute_snomed_concept_id === HAS_STRENGTH.id).map(({ value }): MedicationMeasurement => {
    assert(value.type === 'measurement')
    return { value: Number(value.value), units: value.units }
  })

  const name = row.specific_snomed_concept_name
  const category = asMedicationCategory({ name, category: row.specific_snomed_concept_category })

  return {
    atom: 'taking_medication',
    medication: {
      atom: 'medication',
      snomed_concept: { atom: 'snomed_concept', name, category },
      form: concept(HAS_MANUFACTURED_DOSE_FORM),
      route: concept(ROUTE_OF_ADMINISTRATION),
      strengths,
      medication_id: row.medication_id,
    },
    taken_for: row.taken_for && {
      atom: 'condition',
      snomed_concept: { atom: 'snomed_concept', name: row.taken_for.name, category: row.taken_for.category },
      history: 'active',
      possible: false,
      negative: false,
    },
    schedules: schedulesFromRows(row.schedules),
    notes: row.notes,
  }
}

export function formatTakingMedication(row: TakingMedicationRow): RenderedTakingMedication {
  const taking_medication = asTakingMedication(row)
  return {
    id: row.id,
    patient_id: row.patient_id,
    patient_encounter_id: row.patient_encounter_id,
    created_at: row.created_at,
    taking_medication,
    s_expression: inverseSExpression(taking_medication),
    display: medicationDisplay(taking_medication),
    brand_name: row.brand_name,
    taken_for_record_id: row.taken_for?.record_id ?? null,
  }
}

/*
  The record of the condition the patient takes a medication for: their most recent standing
  finding or evaluation (a diagnosis, say) of that concept which says they have it.
*/
function takenForRecord(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, taken_for }: { patient_id: string; taken_for: Lang['condition'] },
) {
  return trx.selectFrom('patient_records_aggregated')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_records_aggregated.id')
    .where('patient_records_aggregated.patient_id', '=', patient_id)
    .where('patient_records_aggregated.specific_snomed_concept_name', '=', taken_for.snomed_concept.name)
    .where('patient_records_aggregated.specific_snomed_concept_category', '=', taken_for.snomed_concept.category)
    .where('patient_records_aggregated.existence', '=', 'Yes')
    .where((eb) =>
      eb.or([
        eb.exists(eb.selectFrom('patient_findings').whereRef('patient_findings.id', '=', 'patient_records_aggregated.id').select('patient_findings.id')),
        eb.exists(
          eb.selectFrom('patient_evaluations').whereRef('patient_evaluations.id', '=', 'patient_records_aggregated.id').select('patient_evaluations.id'),
        ),
      ])
    )
    .orderBy('patient_records_aggregated.created_at', 'desc')
    .select('patient_records_aggregated.id')
    .limit(1)
    .executeTakeFirst()
}

export type TakingMedicationToInsert = {
  patient_id: string
  patient_encounter_id: string
  // Who the medication was reported to, and the procedure during which it was
  patient_encounter_employee_id: string
  procedure_id: string
  taking_medication: Lang['taking_medication']
  id: string
}

/*
  Inserts everything about one medication the patient takes in a single statement, as the
  trigger that fills patient_records_aggregated needs the measurement rows to exist in the same
  statement as their patient_records row.

  A medication said to be taken for a condition must be for one the patient is on record as
  having: record the condition first. That is a 400 otherwise, rather than a medication quietly
  related to nothing.
*/
export async function insertTakingMedication(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, patient_encounter_id, patient_encounter_employee_id, procedure_id, taking_medication, id }: TakingMedicationToInsert,
): Promise<{ id: string }> {
  const { medication, taken_for, schedules, notes } = taking_medication

  const taken_for_record = taken_for && await takenForRecord(trx, { patient_id, taken_for })
  assertOr400(
    !taken_for || taken_for_record,
    `The patient has no record of ${taken_for?.snomed_concept.name} for a medication to be taken for`,
  )

  const snomedConceptId = ({ name, category }: Lang['snomed_concept']) =>
    trx.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('name', '=', name)
      .where('category', '=', category)
      .select('id')

  const record_rows: InsertRows<'patient_records'> = [{
    id,
    patient_id,
    patient_encounter_id,
    root_snomed_concept_id: TAKING_MEDICATION.id,
    specific_snomed_concept_id: snomedConceptId(medication.snomed_concept),
    notes,
  }]
  const relation_rows: InsertRows<'patient_record_relations'> = []
  const attribute_links: InsertRows<'patient_record_qualifiers'> = []
  const measurement_rows: InsertRows<'patient_measurements'> = []
  const event_rows: InsertRows<'patient_events'> = []

  function addRelation(relationship: { id: string }, { source_id, destination_id }: { source_id: string; destination_id: string }) {
    const relation_id = generateUUID()
    record_rows.push({
      id: relation_id,
      patient_id,
      patient_encounter_id,
      root_snomed_concept_id: RELATIONSHIP.id,
      specific_snomed_concept_id: relationship.id,
    })
    relation_rows.push({ id: relation_id, source_id, destination_id })
  }

  if (taken_for_record) addRelation(DUE_TO, { source_id: id, destination_id: taken_for_record.id })

  // A record qualifying the medication, or one of its schedules
  function addAttribute(
    qualifies_record_id: string,
    attribute: { id: string },
    { root = ATTRIBUTE, value }: { root?: { id: string }; value?: Lang['snomed_concept'] } = {},
  ) {
    const attribute_id = generateUUID()
    record_rows.push({
      id: attribute_id,
      patient_id,
      patient_encounter_id,
      root_snomed_concept_id: root.id,
      specific_snomed_concept_id: attribute.id,
      value_snomed_concept_id: value ? snomedConceptId(value) : null,
      // Increasing, so attributes read back in the order they were given. Kysely has no builder for interval arithmetic.
      created_at: sql<Date>`now() + ${attribute_links.length + 1} * interval '1 microsecond'`,
    })
    attribute_links.push({ id: attribute_id, qualifies_record_id })
    return attribute_id
  }

  if (medication.form) addAttribute(id, HAS_MANUFACTURED_DOSE_FORM, { value: medication.form })
  if (medication.route) addAttribute(id, ROUTE_OF_ADMINISTRATION, { value: medication.route })
  for (const { value, units } of medication.strengths) {
    measurement_rows.push({ id: addAttribute(id, HAS_STRENGTH), value, units })
  }

  // The schedules are given in the order they are taken, so each temporally follows the one before
  let previous_schedule_id: string | null = null
  for (const { dosage, frequency, duration, start } of schedules) {
    // The amount taken each time is the schedule's own value, when it was given
    const schedule_id = addAttribute(id, DOSAGE)
    if (previous_schedule_id) addRelation(TEMPORALLY_FOLLOWS, { source_id: schedule_id, destination_id: previous_schedule_id })
    previous_schedule_id = schedule_id
    if (dosage) measurement_rows.push({ id: schedule_id, ...dosage })
    if (frequency) addAttribute(schedule_id, FREQUENCY, { value: frequency })
    if (duration) measurement_rows.push({ id: addAttribute(schedule_id, DURATION), ...duration })
    if (start) event_rows.push({ id: addAttribute(schedule_id, DATE_TREATMENT_STARTED, { root: EVENT }), datetime: `${start}T00:00:00Z` })
  }

  return trx
    .with('inserting_records', (qb) => qb.insertInto('patient_records').values(record_rows).returning('id'))
    .with('inserting_finding', (qb) => qb.insertInto('patient_findings').values({ id, patient_encounter_employee_id, procedure_id }))
    .with('inserting_medication', (qb) => qb.insertInto('patient_medications').values({ id, medication_id: medication.medication_id }))
    .with('inserting_relation', (qb) => relation_rows.length ? qb.insertInto('patient_record_relations').values(relation_rows) : blankSelection(qb))
    .with('inserting_attribute_links', (qb) => attribute_links.length ? qb.insertInto('patient_record_qualifiers').values(attribute_links) : blankSelection(qb))
    .with('inserting_measurements', (qb) => measurement_rows.length ? qb.insertInto('patient_measurements').values(measurement_rows) : blankSelection(qb))
    .with('inserting_events', (qb) => event_rows.length ? qb.insertInto('patient_events').values(event_rows) : blankSelection(qb))
    .selectFrom('inserting_records')
    .where('inserting_records.id', '=', id)
    .select('inserting_records.id')
    .executeTakeFirstOrThrow()
}
