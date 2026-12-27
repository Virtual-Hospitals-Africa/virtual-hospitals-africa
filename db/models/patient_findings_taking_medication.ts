import { ExpressionBuilder } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import type { MultiScheduleDose, TrxOrDbOrQueryCreator } from '../../types.ts'
import type { DB, SnomedCategory } from '../../db.d.ts'
import generateUUID from '../../util/uuid.ts'
import compact from '../../util/compact.ts'
import { jsonArrayFrom, jsonObjectFrom } from '../helpers.ts'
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
  TEMPORALLY_FOLLOWS,
} from '../../shared/snomed_concepts.ts'
import compactMap from '../../util/compactMap.ts'
import { uniqBy } from '../../util/uniqBy.ts'
import { Lang, MedicationPer, MedicationStrength, SnomedConcept, TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import {
  asMedicationCategory,
  exactTime,
  PRESCRIPTION_FREQUENCY_CONCEPTS,
  scheduleFromRow,
  ScheduleLink,
  schedulesInOrder,
  strengthsDisplay,
} from '../../shared/medications.ts'
import { dosageUnitsFor, matching, withoutImplied } from '../../shared/medication_options.ts'
import { assertOr400 } from '../../util/assertOr.ts'
import { snomed_concept_medicinal_product } from './snomed_concept_medicinal_product.ts'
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

  A brand may be a pack of several kinds of dose, each with strengths of its own. Which of them a
  schedule is of is its Dosage record's notes ("Pink tablet"), and the strengths of that dose qualify
  the Dosage record rather than the medication.

  Schedules are taken one after another, as with a tapering dose. Each after the first is the
  source of a "Temporally follows" patient_record_relations row whose destination is the schedule
  before it, and shared/medications.ts schedulesInOrder puts them back in that order.

  patient_findings.insertTakingMedication and patient_medications.findAll are the way in and out:
  takingMedicationAsFinding turns the node into the finding that insert writes, as any other
  finding is written, and takingMedicationFromRecord reads it back.

  Only what the medication's concept and brand leave open is recorded, see consistentWithSnomed.
  What they say themselves is filled back in when read, see patient_medications.
*/

/*
  The medication as it is to be recorded, checked against the clinical drugs its concept covers: a
  400 when none of them is of the form, route and strengths given, or is dosed in the units given.
  What its concept or brand says already is left out. With no clinical drugs in SNOMED there is
  nothing to check the form, route and strengths against.

  What a brand says takes the place of what was given, so only the rest is checked. That includes
  the strengths recorded of a brand SNOMED has no clinical drug for, which are its own.
*/
export async function consistentWithSnomed<TakingMedication extends Lang['taking_medication']>(
  trx: TrxOrDbOrQueryCreator,
  taking_medication: TakingMedication,
): Promise<TakingMedication> {
  const details = await snomed_concept_medicinal_product.detailsOf(trx, taking_medication.medication)
  const to_record = withoutImplied(taking_medication, details)

  const medication = details.brand ? { ...to_record.medication, doses: null } : taking_medication.medication
  const { snomed_concept: { name }, form, route, doses } = medication
  assertOr400(
    !details.options.length || matching(details.options, medication).length,
    `${name} does not come as ${compact([form?.name, route?.name, doses?.type === 'single' && strengthsDisplay(doses)]).join(', ')}`,
  )

  const dosage_units = dosageUnitsFor(medication, details)
  const pack = details.brand?.doses.type === 'multi' ? details.brand.doses : null
  for (const { dosage, dose_description } of taking_medication.schedules) {
    assertOr400(!dosage || dosage_units.includes(dosage.units), `${name} is dosed in ${dosage_units.join(' or ')}, not ${dosage?.units}`)
    assertOr400(
      pack ? pack.doses.some(({ description }) => description === dose_description) : !dose_description,
      `${details.brand?.name ?? name} has no dose ${dose_description}`,
    )
  }
  return to_record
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

/*
  A medication's schedules (its Dosage records), each with the one it follows. Those no longer on
  record are among them, as the ones after them are still placed by them.
*/
export function scheduleLinksSelection(eb: ExpressionBuilder<DB, 'patient_medications'>) {
  return jsonArrayFrom(
    eb.selectFrom('patient_record_qualifiers as schedule_qualifiers')
      .innerJoin('patient_records as schedule_records', 'schedule_records.id', 'schedule_qualifiers.id')
      .whereRef('schedule_qualifiers.qualifies_record_id', '=', 'patient_medications.id')
      .where('schedule_records.specific_snomed_concept_id', '=', DOSAGE.id)
      // Schedules that follow no other, or the same one, are in the order they were given
      .orderBy('schedule_records.created_at', 'asc')
      .select((eb_schedule) => [
        'schedule_qualifiers.id',
        // Which dose of a pack it is of
        'schedule_records.notes as dose_description',
        eb_schedule.selectFrom('patient_record_relations as follows')
          .innerJoin('patient_records as follows_records', 'follows_records.id', 'follows.id')
          .innerJoin('patient_records_still_valid as follows_still_valid', 'follows_still_valid.id', 'follows.id')
          .whereRef('follows.source_id', '=', 'schedule_qualifiers.id')
          .where('follows_records.specific_snomed_concept_id', '=', TEMPORALLY_FOLLOWS.id)
          .select('follows.destination_id')
          .limit(1)
          .as('follows_id'),
      ]),
  )
}

// A record that qualifies another, as patient_records.baseQuery reads it, with what qualifies it in turn
export type QualifierRow = Pick<IntermediateBaseRecord, 'id' | 'created_at' | 'specific_snomed_concept_id' | 'specific_snomed_concept_name' | 'value'> & {
  qualifiers?: QualifierRow[]
}

function matchingQualifiers(record: { qualifiers?: QualifierRow[] }, attribute: { id: string }): QualifierRow[] {
  return (record.qualifiers ?? []).filter((qualifier) => qualifier.specific_snomed_concept_id === attribute.id)
}

function matchingQualifier(record: { qualifiers?: QualifierRow[] }, attribute: { id: string; name: string }): QualifierRow | null {
  const [qualifier, ...others] = matchingQualifiers(record, attribute)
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
  const ingredient = matchingQualifier(strength, HAS_BASIS_OF_STRENGTH_SUBSTANCE)
  assert(ingredient, 'A strength says what ingredient it is of')
  return { ...measurementOf(strength), ingredient: conceptOf(ingredient) }
}

// The strengths of a medication, or of one of a pack's doses, in the order they were given
function strengthsOf(record: { qualifiers?: QualifierRow[] }): MedicationStrength[] {
  return matchingQualifiers(record, HAS_STRENGTH).sort(byCreatedAt).map(strengthOf)
}

// A date, kept as the event of that day beginning in UTC
function dateOf({ specific_snomed_concept_name, value }: QualifierRow): string {
  assert(value?.type === 'event', `${specific_snomed_concept_name} is an event`)
  return new Date(value.datetime).toISOString().slice(0, 10)
}

function scheduleOf(dosage: QualifierRow, dose_description: string | null): TakingMedicationSchedule {
  const frequency = matchingQualifier(dosage, FREQUENCY)
  const duration = matchingQualifier(dosage, DURATION)
  const start = matchingQualifier(dosage, DATE_TREATMENT_STARTED)
  return scheduleFromRow({
    dosage: dosage.value && measurementOf(dosage),
    frequency: frequency?.value?.type === 'snomed_concept' ? { id: String(frequency.value.snomed_concept_id), name: frequency.value.name } : null,
    frequency_every: frequency?.value?.type === 'measurement' ? measurementOf(frequency) : null,
    duration: duration && measurementOf(duration),
    dose_description,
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
  in the order schedule_links puts them.
*/
export function takingMedicationFromRecord(
  record: {
    specific_snomed_concept_name: string
    specific_snomed_concept_category: SnomedCategory
    notes: string | null
    qualifiers: QualifierRow[]
  },
  { medication_id, schedule_links, taken_for }: {
    medication_id: string | null
    schedule_links: (ScheduleLink & { dose_description: string | null })[]
    taken_for: { name: string; category: SnomedCategory } | null
  },
): Lang['taking_medication'] {
  const form = matchingQualifier(record, HAS_MANUFACTURED_DOSE_FORM)
  const route = matchingQualifier(record, ROUTE_OF_ADMINISTRATION)
  const per_amount = matchingQualifier(record, HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE)
  const per_time = matchingQualifier(record, HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE)
  assert(!(per_amount && per_time), 'A medication is per an amount or a time, not both')
  const per: MedicationPer = per_amount
    ? { type: 'amount', amount: measurementOf(per_amount) }
    : per_time
    ? { type: 'time', time: exactTime(measurementOf(per_time)) }
    : null

  const dosages = matchingQualifiers(record, DOSAGE)
  const schedules = compactMap(schedulesInOrder(schedule_links), ({ id, dose_description }) => {
    const dosage = dosages.find((candidate) => candidate.id === id)
    return dosage && { schedule: scheduleOf(dosage, dose_description), strengths: strengthsOf(dosage) }
  })
  // A dose may be taken on several schedules, each having its strengths
  const doses: MultiScheduleDose['doses'] = uniqBy(
    compactMap(schedules, ({ schedule: { dose_description: description }, strengths }) => description && { description, strengths }),
    ({ description }) => description,
  )
  const strengths = strengthsOf(record)

  const name = record.specific_snomed_concept_name
  const category = asMedicationCategory({ name, category: record.specific_snomed_concept_category })

  return {
    atom: 'taking_medication',
    medication: {
      atom: 'medication',
      snomed_concept: { atom: 'snomed_concept', name, category },
      form: form && conceptOf(form),
      route: route && conceptOf(route),
      doses: doses.length ? { type: 'multi', per, doses } : strengths.length ? { type: 'single', strengths, per } : null,
      medication_id,
    },
    taken_for: taken_for && {
      atom: 'condition',
      snomed_concept: { atom: 'snomed_concept', name: taken_for.name, category: taken_for.category },
      history: 'active',
      possible: false,
      negative: false,
    },
    schedules: schedules.map(({ schedule }) => schedule),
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
  rest: Partial<Pick<AttributeToInsert, 'id' | 'value' | 'measurement' | 'attributes' | 'notes'>> = {},
): AttributeToInsert {
  return { root_snomed_concept: conceptNode(ATTRIBUTE), specific_snomed_concept: conceptNode(specific), value: null, ...rest }
}

// Each strength is qualified by the ingredient it is of, as SNOMED groups them
function strengthAttributes(strengths: MedicationStrength[]): AttributeToInsert[] {
  return strengths.map(({ ingredient, value, units }) =>
    attribute(HAS_STRENGTH, {
      measurement: { value, units },
      attributes: [attribute(HAS_BASIS_OF_STRENGTH_SUBSTANCE, { value: ingredient })],
    })
  )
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
  const { doses } = medication
  const strengthsOfDose = ({ dose_description }: TakingMedicationSchedule) =>
    doses?.type === 'multi' ? doses.doses.find(({ description }) => description === dose_description)?.strengths ?? [] : []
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
        ...(doses?.type === 'single' ? strengthAttributes(doses.strengths) : []),
        // What the strengths are per, under SNOMED's attribute for an amount (concentration) or a time (presentation)
        ...compact<AttributeToInsert>([
          doses?.per?.type === 'amount' && attribute(HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE, { measurement: doses.per.amount }),
          doses?.per?.type === 'time' && attribute(HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE, { measurement: doses.per.time }),
        ]),
        // The amount taken each time is the schedule's own measurement, when it was given
        ...schedules.map((schedule, order) =>
          attribute(DOSAGE, {
            id: schedule_ids[order],
            measurement: schedule.dosage ?? undefined,
            attributes: [...strengthAttributes(strengthsOfDose(schedule)), ...scheduleParts(schedule)],
            notes: schedule.dose_description,
          })
        ),
      ],
    },
    schedule_ids,
  }
}
