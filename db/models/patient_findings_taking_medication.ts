import { Expression, ExpressionBuilder, RawBuilder, sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import type { DB, SnomedCategory } from '../../db.d.ts'
import generateUUID from '../../util/uuid.ts'
import compact from '../../util/compact.ts'
import { asText, jsonArrayFrom, jsonArrayFromColumn, jsonBuildNullableObject, jsonObjectFrom } from '../helpers.ts'
import type { IntermediateBaseRecord } from './patient_records_base.ts'
import {
  ATTRIBUTE,
  DATE_TREATMENT_STARTED,
  DOSAGE,
  DUE_TO,
  DURATION,
  EVENT,
  FREQUENCY,
  HAS_BASIS_OF_STRENGTH_SUBSTANCE,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_MANUFACTURED_DOSE_FORM,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_STRENGTH,
  ROUTE_OF_ADMINISTRATION,
  TAKING_MEDICATION,
} from '../../shared/snomed_concepts.ts'
import { Lang, MedicationStrength, SnomedConcept, TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import { PRESCRIPTION_FREQUENCY_CONCEPTS } from '../../shared/prescription.ts'
import { asMedicationCategory, exactTime, MedicationScheduleRow, scheduleFromRow } from '../../shared/medications.ts'
import { buildExpression } from './s_expression.ts'
import type { AttributeToInsert, FindingToInsert } from './patient_findings.ts'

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

    - "Frequency", an attribute whose value is the concept of that frequency ("Once daily" for od),
      or with a measurement when it is every so many units (8 "hour")
    - "Duration", an attribute with a measurement (5 "day")
    - "Date treatment started", an event

  A Dosage record is also a patient_medication_schedules row, which says where it comes among the
  medication's schedules. patient_findings.insertTakingMedication and patient_medications.findAll
  are the way in and out: takingMedicationAsFinding turns the node into the finding that insert
  writes, as any other finding is written, and takingMedicationFromRecord reads it back.
*/

// The records qualifying the schedule schedule_id as the given attribute: its frequency, say
function schedulePart(trx: TrxOrDbOrQueryCreator, schedule_id: Expression<string>, attribute: { id: string }) {
  return trx.selectFrom('patient_record_qualifiers as part_links')
    .innerJoin('patient_records as part_records', 'part_records.id', 'part_links.id')
    .where('part_links.qualifies_record_id', '=', schedule_id)
    .where('part_records.specific_snomed_concept_id', '=', attribute.id)
}

// The schedules of the medication record_id still on record, in order, as MedicationScheduleRows
export function medicationSchedules(trx: TrxOrDbOrQueryCreator, record_id: Expression<string>): RawBuilder<MedicationScheduleRow[]> {
  return jsonArrayFrom(
    trx.selectFrom('patient_medication_schedules')
      .innerJoin('patient_record_qualifiers as schedule_links', 'schedule_links.id', 'patient_medication_schedules.id')
      .innerJoin('patient_records_still_valid as schedules_still_valid', 'schedules_still_valid.id', 'patient_medication_schedules.id')
      .leftJoin('patient_measurements as dosages', 'dosages.id', 'patient_medication_schedules.id')
      .where('schedule_links.qualifies_record_id', '=', record_id)
      .orderBy('patient_medication_schedules.order', 'asc')
      .select((eb_schedule) => {
        const schedule_id = eb_schedule.ref('patient_medication_schedules.id')
        return [
          jsonBuildNullableObject(eb_schedule.ref('dosages.id'), {
            value: eb_schedule.ref('dosages.value'),
            units: eb_schedule.ref('dosages.units'),
          }).as('dosage'),
          jsonObjectFrom(
            schedulePart(trx, schedule_id, FREQUENCY)
              .innerJoin('snomed_inferred_canonical_name_and_category as frequency', 'frequency.id', 'part_records.value_snomed_concept_id')
              // As text, as JSON would otherwise make the bigint id a number
              .select((eb_frequency) => [asText(eb_frequency, 'frequency.id').as('id'), 'frequency.name']),
          ).as('frequency'),
          jsonObjectFrom(
            schedulePart(trx, schedule_id, FREQUENCY)
              .innerJoin('patient_measurements as every', 'every.id', 'part_links.id')
              .select(['every.value', 'every.units']),
          ).as('frequency_every'),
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

// What the patient takes a medication for, so long as that record still stands
export function takenForSelection(eb: ExpressionBuilder<DB, 'patient_medications'>) {
  return jsonObjectFrom(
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
  )
}

// The ids of a medication's schedules (its Dosage records), in order
export function scheduleIdsSelection(eb: ExpressionBuilder<DB, 'patient_medications'>) {
  return jsonArrayFromColumn(
    'id',
    eb.selectFrom('patient_medication_schedules')
      .innerJoin('patient_record_qualifiers as schedule_links', 'schedule_links.id', 'patient_medication_schedules.id')
      .whereRef('schedule_links.qualifies_record_id', '=', 'patient_medications.id')
      .orderBy('patient_medication_schedules.order', 'asc')
      .select('patient_medication_schedules.id'),
  )
}

// A record that qualifies another, as patient_records.baseQuery reads it, with what qualifies it in turn
export type QualifierRow = Pick<IntermediateBaseRecord, 'id' | 'created_at' | 'specific_snomed_concept_id' | 'specific_snomed_concept_name' | 'value'> & {
  qualifiers?: QualifierRow[]
}

function qualifiersAs(record: { qualifiers?: QualifierRow[] }, attribute: { id: string }): QualifierRow[] {
  return (record.qualifiers ?? []).filter((qualifier) => qualifier.specific_snomed_concept_id === attribute.id)
}

function onlyQualifierAs(record: { qualifiers?: QualifierRow[] }, attribute: { id: string; name: string }): QualifierRow | null {
  const [qualifier, ...others] = qualifiersAs(record, attribute)
  assert(!others.length, `A medication has at most one ${attribute.name}`)
  return qualifier ?? null
}

function conceptOf({ specific_snomed_concept_name, value }: QualifierRow): Lang['snomed_concept'] {
  assert(value?.type === 'snomed_concept', `${specific_snomed_concept_name} is a concept`)
  return { atom: 'snomed_concept', name: value.name, category: value.category }
}

function measurementOf({ specific_snomed_concept_name, value }: QualifierRow): { value: number; units: string } {
  assert(value?.type === 'measurement', `${specific_snomed_concept_name} is a measurement`)
  return { value: Number(value.value), units: value.units }
}

// A strength, with the ingredient it is of qualifying it
function strengthOf(strength: QualifierRow): MedicationStrength {
  const ingredient = onlyQualifierAs(strength, HAS_BASIS_OF_STRENGTH_SUBSTANCE)
  assert(ingredient, 'A strength says what ingredient it is of')
  return { ...measurementOf(strength), ingredient: conceptOf(ingredient) }
}

// A date, kept as the event of that day beginning in UTC
function dateOf({ specific_snomed_concept_name, value }: QualifierRow): string {
  assert(value?.type === 'event', `${specific_snomed_concept_name} is an event`)
  return new Date(value.datetime).toISOString().slice(0, 10)
}

function scheduleOf(dosage: QualifierRow): TakingMedicationSchedule {
  const frequency = onlyQualifierAs(dosage, FREQUENCY)
  const duration = onlyQualifierAs(dosage, DURATION)
  const start = onlyQualifierAs(dosage, DATE_TREATMENT_STARTED)
  return scheduleFromRow({
    dosage: dosage.value && measurementOf(dosage),
    frequency: frequency?.value?.type === 'snomed_concept' ? { id: String(frequency.value.snomed_concept_id), name: frequency.value.name } : null,
    frequency_every: frequency?.value?.type === 'measurement' ? measurementOf(frequency) : null,
    duration: duration && measurementOf(duration),
    start_date: start && dateOf(start),
  })
}

/*
  Earliest first. Nested records come back as JSON, their created_at an ISO string with the
  microseconds Postgres keeps, in one offset, so the strings order as the times do. A Date would
  drop the microseconds that tell apart attributes written in the same millisecond.
*/
function byCreatedAt(a: QualifierRow, b: QualifierRow): number {
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0
}

/*
  The (taking_medication ...) a medication record was inserted as, read off the attribute records
  qualifying it. Strengths are written with increasing created_at, so read in that order; schedules
  in the order schedule_ids gives.
*/
export function takingMedicationFromRecord(
  record: {
    specific_snomed_concept_name: string
    specific_snomed_concept_category: SnomedCategory
    notes: string | null
    qualifiers: QualifierRow[]
  },
  { medication_id, schedule_ids, taken_for }: {
    medication_id: string | null
    schedule_ids: string[]
    taken_for: { name: string; category: SnomedCategory } | null
  },
): Lang['taking_medication'] {
  const form = onlyQualifierAs(record, HAS_MANUFACTURED_DOSE_FORM)
  const route = onlyQualifierAs(record, ROUTE_OF_ADMINISTRATION)
  const strengths = qualifiersAs(record, HAS_STRENGTH)
    .sort(byCreatedAt)
    .map(strengthOf)
  const per_amount = onlyQualifierAs(record, HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE)
  const per_time = onlyQualifierAs(record, HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE)
  assert(!(per_amount && per_time), 'A medication is per an amount or a time, not both')
  const dosages = qualifiersAs(record, DOSAGE)
    .sort((a, b) => schedule_ids.indexOf(a.id) - schedule_ids.indexOf(b.id))

  const name = record.specific_snomed_concept_name
  const category = asMedicationCategory({ name, category: record.specific_snomed_concept_category })

  return {
    atom: 'taking_medication',
    medication: {
      atom: 'medication',
      snomed_concept: { atom: 'snomed_concept', name, category },
      form: form && conceptOf(form),
      route: route && conceptOf(route),
      strengths: strengths.length ? strengths : null,
      per: per_amount ? { type: 'amount', amount: measurementOf(per_amount) } : per_time ? { type: 'time', time: exactTime(measurementOf(per_time)) } : null,
      medication_id,
    },
    taken_for: taken_for && {
      atom: 'condition',
      snomed_concept: { atom: 'snomed_concept', name: taken_for.name, category: taken_for.category },
      history: 'active',
      possible: false,
      negative: false,
    },
    schedules: dosages.map(scheduleOf),
    notes: record.notes,
  }
}

/*
  The record of the condition the patient takes a medication for: their most recent record that
  (condition ...) finds, a finding or a diagnosis saying they have it. When the page names the
  record, only that one, so long as it is such a record of this patient.
*/
export function takenForRecord(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, taken_for, record_id }: { patient_id: string; taken_for: Lang['condition']; record_id?: string },
) {
  return buildExpression(trx, { patient_id, record_id }, taken_for)
    .orderBy('patient_records_aggregated.created_at', 'desc')
    .limit(1)
    .executeTakeFirst()
}

function conceptNode({ name, category }: SnomedConcept): Lang['snomed_concept'] {
  return { atom: 'snomed_concept', name, category }
}

// An attribute record qualifying the medication, or one of its schedules
function attribute(
  specific: SnomedConcept,
  rest: Partial<Pick<AttributeToInsert, 'id' | 'value' | 'measurement' | 'attributes'>> = {},
): AttributeToInsert {
  return { root_snomed_concept: conceptNode(ATTRIBUTE), specific_snomed_concept: conceptNode(specific), value: null, ...rest }
}

// What else was said of a schedule, each qualifying its Dosage record
function scheduleParts({ frequency, duration, start }: TakingMedicationSchedule): AttributeToInsert[] {
  return compact<AttributeToInsert>([
    frequency && attribute(
      FREQUENCY,
      typeof frequency === 'string' ? { value: conceptNode(PRESCRIPTION_FREQUENCY_CONCEPTS[frequency]) } : { measurement: frequency.every },
    ),
    duration && attribute(DURATION, { measurement: duration }),
    // A date, kept as the event of that day beginning in UTC
    start && {
      root_snomed_concept: conceptNode(EVENT),
      specific_snomed_concept: conceptNode(DATE_TREATMENT_STARTED),
      value: { atom: 'event', datetime: `${start}T00:00:00Z`, location: null },
    },
  ])
}

/*
  The finding a (taking_medication ...) is, as diagnosisToEvaluation gives the evaluation a
  (diagnosis ...) is, with the ids of its schedules' Dosage records in order. What it is taken
  for is not part of it, see patient_findings.insertTakingMedication.
*/
export function takingMedicationAsFinding(
  { medication, schedules, notes }: Lang['taking_medication'],
): { finding: FindingToInsert; schedule_ids: string[] } {
  const schedule_ids = schedules.map(() => generateUUID())
  return {
    finding: {
      atom: 'finding',
      root_snomed_concept: conceptNode(TAKING_MEDICATION),
      specific_snomed_concept: medication.snomed_concept,
      value_snomed_concept: null,
      existence: 'Yes',
      qualifiers: [],
      excluding: [],
      exact: false,
      history: 'ever',
      notes,
      attributes: [
        ...compact<AttributeToInsert>([
          medication.form && attribute(HAS_MANUFACTURED_DOSE_FORM, { value: medication.form }),
          medication.route && attribute(ROUTE_OF_ADMINISTRATION, { value: medication.route }),
        ]),
        // Each strength is qualified by the ingredient it is of, as SNOMED groups them
        ...(medication.strengths ?? []).map(({ ingredient, value, units }) =>
          attribute(HAS_STRENGTH, {
            measurement: { value, units },
            attributes: [attribute(HAS_BASIS_OF_STRENGTH_SUBSTANCE, { value: ingredient })],
          })
        ),
        // What the strengths are per, under SNOMED's attribute for an amount (concentration) or a time (presentation)
        ...compact<AttributeToInsert>([
          medication.per?.type === 'amount' && attribute(HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE, { measurement: medication.per.amount }),
          medication.per?.type === 'time' && attribute(HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE, { measurement: medication.per.time }),
        ]),
        // The amount taken each time is the schedule's own measurement, when it was given
        ...schedules.map((schedule, order) =>
          attribute(DOSAGE, { id: schedule_ids[order], measurement: schedule.dosage ?? undefined, attributes: scheduleParts(schedule) })
        ),
      ],
    },
    schedule_ids,
  }
}
