import { Expression, RawBuilder, sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import generateUUID from '../../util/uuid.ts'
import compact from '../../util/compact.ts'
import { asText, jsonArrayFrom, jsonBuildNullableObject, jsonObjectFrom } from '../helpers.ts'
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
  ROUTE_OF_ADMINISTRATION,
  TAKING_MEDICATION,
} from '../../shared/snomed_concepts.ts'
import { Lang, MedicationMeasurement, SnomedConcept, TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { PRESCRIPTION_FREQUENCY_CONCEPTS } from '../../shared/prescription.ts'
import { asMedicationCategory, MedicationDisplay, medicationDisplay, MedicationScheduleRow, scheduleFromRow } from '../../shared/medications.ts'
import { buildExpression } from './s_expression.ts'
import type { AttributeToInsert, FindingToInsert } from './patient_findings.ts'
import { base } from './_base.ts'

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
  medication's schedules. patient_findings.insertTakingMedication and
  patient_findings.findAllTakingMedication are the way in and out: takingMedicationAsFinding
  turns the node into the finding that insert writes, as any other finding is written.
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
    schedules: row.schedules.map(scheduleFromRow),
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
        ...medication.strengths.map((measurement) => attribute(HAS_STRENGTH, { measurement })),
        // The amount taken each time is the schedule's own measurement, when it was given
        ...schedules.map((schedule, order) =>
          attribute(DOSAGE, { id: schedule_ids[order], measurement: schedule.dosage ?? undefined, attributes: scheduleParts(schedule) })
        ),
      ],
    },
    schedule_ids,
  }
}

export const patient_findings_taking_medication = base({
  top_level_table: 'patient_medications',
  baseQuery() {
    
  }
})