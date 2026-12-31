import { AgeDetermination, Existence, ExtantProcedureOrCreationIntent, IdSelection, InsertRows, Maybe, TrxOrDbOrQueryCreator } from '../../types.ts'
import { asText, blankSelection, caseWhenMatching, jsonBuildObject, literalBoolean, literalJsonArray, literalString } from '../helpers.ts'
import generateUUID from '../../util/uuid.ts'
import { baseInsertMany, patient_records, PatientRecordsSearch } from './patient_records.ts'
import { ExpressionBuilder, sql } from 'kysely'
import type { DB } from '../../db.d.ts'
import { base, QueryResult } from './_base.ts'

import { buildExpression, maybeSnomedConceptBase, snomedConceptBase } from './s_expression.ts'
import { markSuperseded, type RecordInvalidReason } from './patient_records_base.ts'
import { Priority, PRIORITY_SNOMED_CODES, TARGET_TIME_TO_TREATMENT_MINUTES } from '../../shared/priorities.ts'
import { tews_component } from '../../util/validators.ts'
import assertHasProperty from '../../util/assertHasProperty.ts'
import {
  EventValue,
  insertable_finding_base,
  InsertableFindingBase,
  Lang,
  MeasurementComparison,
  MedicationMeasurement,
} from '../../shared/s_expression_schemas.ts'
import { asNode, parseExpressionExpectingAtom, parseWithSchema } from '../../shared/s_expression.ts'
import { consistentWithSnomed, takenForRecord, takingMedicationAsFinding } from './patient_findings_taking_medication.ts'
import { asExistence } from '../../shared/existence.ts'
import { formatRecord } from '../../shared/patient_records.ts'
import {
  ALTERED,
  DUE_TO,
  ENTERED_IN_ERROR,
  EVALUATION_ACTION,
  EVENT,
  MEASUREMENT_FINDING,
  NO_QUALIFIER,
  PRIORITY,
  PROCEDURE,
  RELATIONSHIP,
  SEVERITY_SCORE,
  TEMPORALLY_FOLLOWS,
  UNKNOWN_QUALIFIER,
  YES_QUALIFIER,
} from '../../shared/snomed_concepts.ts'
import isString from '../../util/isString.ts'
import compact from '../../util/compact.ts'
import { assert } from 'std/assert/assert.ts'

import { SNOMED_CONCEPT_IDS_TO_WORKFLOW_NAMES } from '../../shared/workflow.ts'
import { patient_procedures } from './patient_procedures.ts'
import { pMap } from '../../util/inParallel.ts'
import { patient_record_satisfying_due_tos } from './patient_record_satisfying_due_tos.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { SATS_2023_RULE_NAME } from '../../shared/sats.ts'
import { assertOr400, assertOr409 } from '../../util/assertOr.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'

export type PatientFindingsSearch = PatientRecordsSearch & {
  procedure_id?: string | IdSelection
  // s_expression?: string | Lang['finding']
  not_measurements?: boolean
  include_negative?: boolean
}

export type IntermediateFinding = QueryResult<typeof patient_findings.baseQuery>
type InsertCommon = {
  patient_id: string
  patient_encounter_id: string
  patient_encounter_employee_id: string
}

export type PriorityToInsert =
  & { level: Priority }
  & (
    {
      by_system: false
      rule_id?: never
    } | {
      // A priority set by the system is attributed to the rule that set it
      by_system: true
      rule_id: string
    }
  )

export type FindingNodeToInsert = InsertableFindingBase & {
  // Callers may supply the record id, as when the frontend generates it ahead of time
  id?: string
  priority?: Maybe<PriorityToInsert>
  score?: {
    value: number | null
    evaluation_snomed_concept_id: string
  }
}

export type MeasurementToInsert = MeasurementComparison & {
  priority?: Maybe<PriorityToInsert>
  score?: number | null
}

// A medication the patient says they take, inserted as a finding
export type TakingMedicationNodeToInsert = Lang['taking_medication'] & {
  // Callers may supply the record id, as when the frontend generates it ahead of time
  id?: string
  // The record of the condition it is taken for, when the page knows it. Otherwise the most recent.
  taken_for_record_id?: string
}

type FindingsInsert = InsertCommon & {
  employment_id: string
  patient_age_determination: AgeDetermination
  procedure: ExtantProcedureOrCreationIntent
  findings: Array<FindingNodeToInsert | string>
  measurements?: Array<MeasurementToInsert>
}

type InsertTakingMedicationInput = InsertProcedureCommon & {
  patient_age_determination: AgeDetermination
  taking_medication: TakingMedicationNodeToInsert | string
}

// A medication the patient takes is a finding, but only insertTakingMedication inserts one
function assertNotTakingMedication(finding: FindingNodeToInsert | string) {
  const atom = isString(finding) ? finding.trim().match(/^\((\w+)/)?.[1] : (finding as { atom: string }).atom
  assert(atom !== 'taking_medication', 'patient_findings.insertMany does not insert medications the patient takes, use insertTakingMedication')
}

export type NegativeFindingToInsert = FindingNodeToInsert & {
  existence: 'No'
  priority?: null
  score?: undefined
}

type InsertProcedureCommon = InsertCommon & {
  employment_id: string
  procedure: ExtantProcedureOrCreationIntent
}

type InsertNegativeInput = InsertProcedureCommon & {
  // Which (no X) due_tos apply, for tagging
  patient_age_determination: AgeDetermination
  findings: Array<NegativeFindingToInsert | string>
}

type InsertOnePositiveInput = InsertProcedureCommon & {
  patient_age_determination: AgeDetermination
  finding: FindingNodeToInsert | string
}

type InsertMeasurementsInput = InsertProcedureCommon & {
  patient_age_determination: AgeDetermination
  measurements: MeasurementToInsert[]
}

// The result of the precise methods, which spreads straight into the data of a FindingsAdded event
export type InsertResult = {
  procedure_id: string
  records: InsertedRecord[]
}

export type InsertedRecord = {
  id: string
  existence: Existence
}

/*
  Callers dispatch events about what was just inserted, so they need each
  record's existence alongside its id rather than having to derive it themselves.
*/
function insertedRecord(
  { record_id, value_snomed_concept }: {
    record_id: string
    value_snomed_concept: Maybe<Lang['snomed_concept']>
  },
): InsertedRecord {
  return {
    id: record_id,
    existence: asExistence(value_snomed_concept),
  }
}

// A finding as the node it is parsed to, ready for the insert
function prepareFinding(
  { patient_id, patient_encounter_id }: Pick<InsertCommon, 'patient_id' | 'patient_encounter_id'>,
  finding: FindingNodeToInsert | string,
) {
  const finding_node = asNode(finding, 'finding')
  assertHasProperty(finding_node, 'root_snomed_concept')
  assertHasProperty(finding_node, 'specific_snomed_concept')
  const priority = typeof finding === 'object' && 'priority' in finding ? finding.priority : undefined
  const score = typeof finding === 'object' && 'score' in finding ? finding.score : undefined
  const record_id = typeof finding === 'object' && finding.id ? finding.id : generateUUID()
  return {
    patient_id,
    patient_encounter_id,
    record_id,
    ...finding_node,
    attributes: finding_node.attributes.map(attributeToInsert),
    priority,
    score,
  }
}

// A number is SNOMED's concrete value; what a health worker gives as a number is a measurement
function attributeToInsert({ value, ...attribute }: Lang['attribute']): AttributeToInsert {
  assert(typeof value !== 'number', `${attribute.specific_snomed_concept.name} has a number as its value, which is not recorded`)
  return { ...attribute, value }
}

function prepareMeasurement(
  { patient_id, patient_encounter_id }: Pick<InsertCommon, 'patient_id' | 'patient_encounter_id'>,
  measurement: MeasurementToInsert,
) {
  const priority = 'priority' in measurement ? measurement.priority : undefined
  const score = 'score' in measurement ? measurement.score : undefined
  const { measurement: { snomed_concept, units }, value } = measurement as MeasurementComparison
  return {
    patient_id,
    patient_encounter_id,
    record_id: generateUUID(),
    root_snomed_concept: { atom: 'snomed_concept' as const, ...MEASUREMENT_FINDING } as Lang['snomed_concept'],
    specific_snomed_concept: snomed_concept,
    value_snomed_concept: null,
    measurement_node: { snomed_concept, units },
    measurement_value: value,
    attributes: [],
    priority,
    score,
  }
}

/*
  An attribute as the insert takes it. Beyond a (finding ...)'s attributes, it may hold a
  measurement and attributes of its own, as a medication's schedule does (see
  patient_findings_taking_medication.ts). Callers may supply its id to refer to it elsewhere.
*/
export type AttributeToInsert = {
  id?: string
  root_snomed_concept: Lang['snomed_concept']
  specific_snomed_concept: Lang['snomed_concept']
  value: Lang['snomed_concept'] | EventValue | null
  measurement?: MedicationMeasurement
  attributes?: AttributeToInsert[]
  notes?: string | null
}

// A finding as the insert takes it, as (taking_medication ...) is turned into
export type FindingToInsert = Omit<InsertableFindingBase, 'attributes'> & {
  attributes: AttributeToInsert[]
  notes?: string | null
}

type PreparedFinding =
  & Omit<ReturnType<typeof prepareFinding>, 'attributes'>
  & Pick<FindingToInsert, 'attributes' | 'notes'>
type PreparedMeasurement = ReturnType<typeof prepareMeasurement>

function isNegativeValue(value_snomed_concept: Maybe<Lang['snomed_concept']>) {
  return asExistence(value_snomed_concept) === 'No'
}

export function isNegativeFinding(finding: FindingNodeToInsert): finding is NegativeFindingToInsert {
  const existence = asExistence(finding.value_snomed_concept)
  return existence === 'No' && !finding.priority && finding.score == null
}

// The insert of the findings and everything hanging off them, before due_to tagging
function insertSansDueTo(
  trx: TrxOrDbOrQueryCreator,
  {
    patient_id,
    patient_encounter_id,
    employment_id,
    patient_encounter_employee_id,
    procedure,
    findings_to_insert,
    measurements_to_insert,
  }: InsertProcedureCommon & {
    findings_to_insert: PreparedFinding[]
    measurements_to_insert: PreparedMeasurement[]
  },
) {
  /*
    With if_not_already_exists, procedure.procedure_id is a query for a procedure that may or may
    not exist yet. The procedure_record CTE below resolves to either that existing record or the one
    inserted here, so dependent rows reference it via a subquery rather than a fixed id.
  */
  const procedure_id = procedure.if_not_already_exists ? sql<string>`(select id from procedure_record)` : procedure.procedure_id || generateUUID()
  const new_procedure_id = generateUUID()

  const records_to_insert = [...findings_to_insert, ...measurements_to_insert]

  const attribute_records: InsertRows<'patient_records'> = []
  const attribute_qualifiers: InsertRows<'patient_record_qualifiers'> = []
  const event_values: InsertRows<'patient_events'> = []
  const triage_level_records: InsertRows<'patient_records'> = []
  const triage_level_evaluations: InsertRows<'patient_evaluations'> = []
  const triage_level_values: InsertRows<'patient_triage_level'> = []
  const triage_relation_records: InsertRows<'patient_records'> = []
  const triage_relations: InsertRows<'patient_record_relations'> = []
  const score_records: InsertRows<'patient_records'> = []
  const score_evaluations: InsertRows<'patient_evaluations'> = []
  const score_values: InsertRows<'patient_evaluation_scores'> = []

  const attribute_measurements: InsertRows<'patient_measurements'> = []

  // An attribute qualifies the record or attribute it is given on, and in turn by its own attributes
  function collectAttributes(attributes: AttributeToInsert[], qualifies_record_id: string) {
    for (const { id, root_snomed_concept, specific_snomed_concept, value, measurement, attributes: own_attributes, notes = null } of attributes) {
      const attribute_id = id || generateUUID()
      const is_event = value?.atom === 'event'

      attribute_records.push({
        id: attribute_id,
        patient_id,
        patient_encounter_id,
        root_snomed_concept_id: is_event ? EVENT.id : snomedConceptBase(trx, root_snomed_concept),
        specific_snomed_concept_id: snomedConceptBase(trx, specific_snomed_concept),
        value_snomed_concept_id: is_event ? null : maybeSnomedConceptBase(trx, value),
        notes,
        // Increasing, so repeated attributes (a medication's strengths) read back in the order given.
        // Kysely has no builder for interval arithmetic.
        created_at: sql<Date>`now() + ${attribute_records.length + 1} * interval '1 microsecond'`,
      })

      attribute_qualifiers.push({
        id: attribute_id,
        qualifies_record_id,
      })

      if (is_event) {
        event_values.push({
          id: attribute_id,
          datetime: value.datetime,
        })
      }

      if (measurement) {
        attribute_measurements.push({
          id: attribute_id,
          value: measurement.value,
          units: measurement.units,
        })
      }

      collectAttributes(own_attributes ?? [], attribute_id)
    }
  }

  for (const record of records_to_insert) {
    const { record_id, attributes, priority, score } = record
    collectAttributes(attributes, record_id)

    // Collect priority/triage level
    if (priority) {
      const triage_level_evaluation_id = generateUUID()
      const relation_id = generateUUID()
      const value_snomed_concept_id = PRIORITY_SNOMED_CODES[priority.level]
      const target_treatment_minutes = TARGET_TIME_TO_TREATMENT_MINUTES[priority.level]

      triage_level_records.push({
        id: triage_level_evaluation_id,
        patient_id,
        patient_encounter_id,
        root_snomed_concept_id: EVALUATION_ACTION.id,
        specific_snomed_concept_id: PRIORITY.id,
        value_snomed_concept_id,
      })

      triage_level_evaluations.push({
        id: triage_level_evaluation_id,
        employment_id: priority.by_system ? null : employment_id,
        by_system: priority.by_system,
        rule_id: priority.rule_id,
        procedure_id,
      })

      triage_level_values.push({
        id: triage_level_evaluation_id,
        target_treatment_time: sql<Date>`now() + interval '${sql.raw(target_treatment_minutes.toString())} minutes'`,
      })

      triage_relation_records.push({
        id: relation_id,
        patient_id,
        patient_encounter_id,
        root_snomed_concept_id: RELATIONSHIP.id,
        specific_snomed_concept_id: DUE_TO.id,
      })

      triage_relations.push({
        id: relation_id,
        source_id: triage_level_evaluation_id,
        destination_id: record_id,
      })
    }

    // Collect score
    if (score != null) {
      const score_value = typeof score === 'object' ? score.value : score
      const evaluation_snomed_concept_id = typeof score === 'object' ? score.evaluation_snomed_concept_id : SEVERITY_SCORE.id

      if (score_value != null) {
        const score_evaluation_id = generateUUID()

        score_records.push({
          id: score_evaluation_id,
          patient_id,
          patient_encounter_id,
          root_snomed_concept_id: EVALUATION_ACTION.id,
          specific_snomed_concept_id: evaluation_snomed_concept_id,
          value_snomed_concept_id: null,
        })

        score_evaluations.push({
          id: score_evaluation_id,
          evaluates_record_id: record_id,
          employment_id: null,
          by_system: true,
          // Scores are the SATS scores
          rule_id: SATS_2023_RULE_NAME,
          procedure_id,
        })

        score_values.push({
          id: score_evaluation_id,
          score: score_value,
        })
      }
    }
  }

  const query = baseInsertMany(trx, records_to_insert)
    .with(
      'maybe_inserting_procedure_record',
      (qb) =>
        procedure.if_not_already_exists
          ? qb.insertInto('patient_records')
            .columns(['id', 'patient_id', 'patient_encounter_id', 'root_snomed_concept_id', 'specific_snomed_concept_id'])
            .expression(
              qb.selectNoFrom([
                literalString(new_procedure_id).as('id'),
                literalString(patient_id).as('patient_id'),
                literalString(patient_encounter_id).as('patient_encounter_id'),
                literalString(PROCEDURE.id).as('root_snomed_concept_id'),
                literalString(procedure.create_with_specific_snomed_concept_id).as('specific_snomed_concept_id'),
              ]).where(({ not, exists }) => not(exists(procedure.procedure_id))),
            ).returning('id')
          : procedure.create_with_specific_snomed_concept_id
          ? qb.insertInto('patient_records')
            .values({
              id: procedure_id,
              patient_id,
              patient_encounter_id,
              root_snomed_concept_id: PROCEDURE.id,
              specific_snomed_concept_id: procedure.create_with_specific_snomed_concept_id,
            }).returning('id')
          : qb.selectNoFrom([
            literalString(procedure.procedure_id!).as('id'),
          ]),
    ).with(
      'procedure_record',
      (qb) => {
        const maybe_inserted = qb.selectFrom('maybe_inserting_procedure_record').select('id')
        // All CTEs share one snapshot, so at most one side of this union yields a row
        return procedure.if_not_already_exists ? maybe_inserted.unionAll(procedure.procedure_id).limit(1) : maybe_inserted
      },
    ).with(
      'inserting_procedure',
      (qb) =>
        procedure.if_not_already_exists
          ? qb.insertInto('patient_procedures')
            .columns(['id', 'employment_id'])
            .expression(
              qb.selectFrom('maybe_inserting_procedure_record').select([
                'id',
                literalString(employment_id).as('employment_id'),
              ]),
            )
          : procedure.create_with_specific_snomed_concept_id
          ? qb.insertInto('patient_procedures')
            .values({
              id: procedure_id,
              employment_id,
            })
          : blankSelection(qb),
    )
    .with(
      'inserting_findings',
      (qb) =>
        qb.insertInto('patient_findings').values(
          [
            ...findings_to_insert.map(({ record_id }) => ({
              id: record_id,
              procedure_id,
              patient_encounter_employee_id,
            })),
            ...measurements_to_insert.map(({ record_id }) => ({
              id: record_id,
              procedure_id,
              patient_encounter_employee_id,
            })),
          ],
        ),
    )
    /*
      The CTEs below return what they insert, or an empty selection of the same shape: sibling CTEs
      share one snapshot, so RETURNING output is the only view of them within the statement. The
      due_to tagging does not need them (it runs after the statement, in afterInsert).
    */
    .with(
      'inserting_patient_measurements',
      (qb) =>
        measurements_to_insert.length || attribute_measurements.length
          ? qb.insertInto('patient_measurements').values([
            ...measurements_to_insert.map((m) => ({
              id: m.record_id,
              units: m.measurement_node.units,
              value: m.measurement_value.toFixed(),
            })),
            ...attribute_measurements,
          ]).returningAll()
          : qb.selectFrom('patient_measurements').selectAll().where(literalBoolean(false)),
    )
    .with(
      'inserting_attribute_records',
      (qb) =>
        attribute_records.length
          ? qb.insertInto('patient_records').values(attribute_records).returningAll()
          : qb.selectFrom('patient_records').selectAll().where(literalBoolean(false)),
    ).with(
      'inserting_attribute_qualifier_links',
      (qb) =>
        attribute_records.length
          ? qb.insertInto('patient_record_qualifiers').values(attribute_qualifiers).returningAll()
          : qb.selectFrom('patient_record_qualifiers').selectAll().where(literalBoolean(false)),
    ).with(
      'inserting_patient_events',
      (qb) =>
        event_values.length
          ? qb.insertInto('patient_events').values(event_values).returningAll()
          : qb.selectFrom('patient_events').selectAll().where(literalBoolean(false)),
    ).with(
      'inserting_triage_level_records',
      (qb) => triage_level_records.length ? qb.insertInto('patient_records').values(triage_level_records) : blankSelection(qb),
    ).with(
      'inserting_triage_level_evaluations',
      (qb) =>
        triage_level_evaluations.length
          ? qb.insertInto('patient_evaluations').values(
            triage_level_evaluations,
          )
          : blankSelection(qb),
    ).with(
      'inserting_triage_levels',
      (qb) => triage_level_values.length ? qb.insertInto('patient_triage_level').values(triage_level_values) : blankSelection(qb),
    ).with(
      'inserting_triage_relation_records',
      (qb) => triage_relation_records.length ? qb.insertInto('patient_records').values(triage_relation_records) : blankSelection(qb),
    ).with(
      'inserting_triage_relations',
      (qb) => triage_relations.length ? qb.insertInto('patient_record_relations').values(triage_relations) : blankSelection(qb),
    ).with(
      'inserting_score_records',
      (qb) => score_records.length ? qb.insertInto('patient_records').values(score_records) : blankSelection(qb),
    ).with(
      'inserting_score_evaluations',
      (qb) =>
        score_evaluations.length
          ? qb.insertInto('patient_evaluations').values(
            score_evaluations,
          )
          : blankSelection(qb),
    ).with(
      'inserting_scores',
      (qb) => score_values.length ? qb.insertInto('patient_evaluation_scores').values(score_values) : blankSelection(qb),
    )

  return query
}

type InsertStatement = ReturnType<typeof insertSansDueTo>

// What the statement inserted, with the id of the procedure it is under
function selectInsertResult(
  query: InsertStatement,
  records: Array<PreparedFinding | PreparedMeasurement>,
): Promise<InsertResult> {
  return query
    .selectFrom('inserting_records')
    .innerJoin('procedure_record', (join) => join.onTrue())
    .groupBy('procedure_record.id')
    .select([
      'procedure_record.id as procedure_id',
      literalJsonArray(records.map(insertedRecord)).as('records'),
    ])
    .executeTakeFirstOrThrow()
}

// The procedure a finding was recorded under, from its row joined as procedures_aggregated
export function asPartOfProcedureFields(
  eb: ExpressionBuilder<DB & { procedures_aggregated: DB['patient_records_aggregated'] }, 'procedures_aggregated'>,
) {
  return {
    id: eb.ref('procedures_aggregated.id'),
    root_snomed_concept_id: asText(eb, 'procedures_aggregated.root_snomed_concept_id'),
    root_snomed_concept_name: eb.ref('procedures_aggregated.root_snomed_concept_name'),
    root_snomed_concept_category: eb.ref('procedures_aggregated.root_snomed_concept_category'),
    specific_snomed_concept_id: asText(eb, 'procedures_aggregated.specific_snomed_concept_id'),
    specific_snomed_concept_name: eb.ref('procedures_aggregated.specific_snomed_concept_name'),
    specific_snomed_concept_category: eb.ref('procedures_aggregated.specific_snomed_concept_category'),
    workflow_step_name: caseWhenMatching(eb, eb.ref('procedures_aggregated.specific_snomed_concept_id'), SNOMED_CONCEPT_IDS_TO_WORKFLOW_NAMES),
  }
}

export const patient_findings = base({
  top_level_table: 'patient_findings',
  baseQuery(
    trx: TrxOrDbOrQueryCreator,
    opts: PatientFindingsSearch,
  ) {
    let qb = patient_records.baseQuery(trx, opts)
      .innerJoin(
        'patient_findings',
        'patient_findings.id',
        'patient_records_aggregated.id',
      )
      .innerJoin(
        'patient_records_aggregated as procedures_aggregated',
        'patient_findings.procedure_id',
        'procedures_aggregated.id',
      )
      // A medication the patient says they take is also a patient_findings row, but it is not a
      // (typical) finding: patient_medications reads it
      .leftJoin(
        'patient_medications as self_reported_medications',
        'self_reported_medications.id',
        'patient_findings.id',
      )
      .where('self_reported_medications.id', 'is', null)
      .select((eb) => [
        literalString('finding').$castTo<'finding'>().as('type'),
        'patient_findings.patient_encounter_employee_id',

        jsonBuildObject(asPartOfProcedureFields(eb)).as('as_part_of_procedure'),

        eb.selectFrom('patient_evaluation_scores')
          .innerJoin(
            'patient_records as score_patient_records',
            'patient_evaluation_scores.id',
            'score_patient_records.id',
          )
          .innerJoin('patient_records_still_valid as score_valid', 'score_valid.id', 'score_patient_records.id')
          .innerJoin(
            'patient_evaluations as score_evaluations',
            'patient_evaluation_scores.id',
            'score_evaluations.id',
          )
          .whereRef(
            'score_evaluations.evaluates_record_id',
            '=',
            'patient_records_aggregated.id',
          )
          .select('patient_evaluation_scores.score')
          .orderBy('score_patient_records.created_at', 'desc')
          .limit(1)
          .as('score'),

        // invalid_reason: ENTERED_IN_ERROR or ALTERED once the finding is invalidated, null while it is valid.
        // Only non-null with include_invalid, since invalid findings are filtered out otherwise.
        eb.selectFrom('patient_evaluations as invalidating_evaluations')
          .innerJoin('patient_records as invalidating_records', 'invalidating_records.id', 'invalidating_evaluations.id')
          .whereRef('invalidating_evaluations.evaluates_record_id', '=', 'patient_records_aggregated.id')
          .where('invalidating_records.specific_snomed_concept_id', 'in', [ALTERED.id, ENTERED_IN_ERROR.id])
          .select((eb) =>
            eb.case()
              .when('invalidating_records.specific_snomed_concept_id', '=', ENTERED_IN_ERROR.id)
              .then(literalString('ENTERED_IN_ERROR'))
              .else(literalString('ALTERED'))
              .end()
              .$castTo<RecordInvalidReason>()
              .as('invalid_reason')
          )
          .orderBy('invalidating_records.created_at', 'desc')
          .limit(1)
          .as('invalid_reason'),
      ])

    if (opts?.procedure_id) {
      qb = qb.where(
        'patient_findings.procedure_id',
        isString(opts.procedure_id) ? '=' : 'in',
        opts.procedure_id,
      )
    }
    if (!opts?.include_negative) {
      qb = qb.where(
        'patient_records_aggregated.existence',
        '=',
        'Yes',
      )
    }
    if (opts?.not_measurements) {
      qb = qb.leftJoin(
        'patient_measurements',
        'patient_findings.id',
        'patient_measurements.id',
      ).where('patient_measurements.id', 'is', null)
    }
    return qb
  },
  formatResult: (finding) => {
    if (finding.score != null) {
      tews_component.parse(finding.score)
    }

    return formatRecord(finding)
  },
  /*
    The nurse says the record `record_id` is no longer present. `s_expression` is that record as the
    page showed it, a finding recorded Yes or a diagnosis, so nothing is read to know what it was.
    The record has to be a still-valid record of this patient matching it, by live evaluation, else
    409, before anything is written.

    A finding's No is recorded in this encounter and the record marked RESOLVED with the No as the
    marker's evidence, so marking the No in error brings it back. With it resolved the No may now
    satisfy (no (active (condition X))), which it could not when it was tagged, so it is tagged again.

    A diagnosis has no No: it still stands as the diagnosis made then, and is only marked RESOLVED,
    under the procedure for the step the nurse is on. Brief history, the one page resolving
    diagnoses, records the condition's No itself when submitted.
  */
  async recordResolved(
    trx: TrxOrDbOrQueryCreator,
    { s_expression, record_id, ...insert }: InsertProcedureCommon & {
      patient_age_determination: AgeDetermination
      s_expression: InsertableFindingBase | Lang['diagnosis']
      record_id: string
    },
  ): Promise<InsertResult> {
    const { patient_id, patient_encounter_id, patient_age_determination, employment_id, procedure } = insert
    const is_diagnosis = s_expression.atom === 'diagnosis'
    if (!is_diagnosis) {
      assertEquals(s_expression.existence, 'Yes', 'recordResolved takes the finding recorded present, as it was recorded')
    }

    const record_being_resolved = await buildExpression(
      trx,
      { patient_id, patient_encounter_id, record_id },
      is_diagnosis ? s_expression : { ...s_expression, history: 'ever' },
    ).executeTakeFirst()
    assertOr409(record_being_resolved, `${record_id} is not a still-valid ${inverseSExpression(s_expression)} of this patient`)

    if (is_diagnosis) {
      const { procedure_id } = await patient_procedures.ensureForWorkflowStep(trx, { patient_id, patient_encounter_id, employment_id, procedure })
      await markSuperseded(trx, {
        patient_id,
        patient_encounter_id,
        author: { by_system: false, employment_id, procedure_id },
        marker: 'RESOLVED',
        superseded: [{ record_id }],
      })
      return { procedure_id, records: [] }
    }

    const result = await patient_findings.insertManyNegative(trx, {
      ...insert,
      findings: [{
        ...s_expression,
        existence: 'No',
        value_snomed_concept: { atom: 'snomed_concept', name: NO_QUALIFIER.name, category: NO_QUALIFIER.category },
      }],
    })

    const [no] = result.records
    const author = { by_system: false as const, employment_id, procedure_id: result.procedure_id }
    await markSuperseded(trx, {
      patient_id,
      patient_encounter_id,
      author,
      marker: 'RESOLVED',
      superseded: [{ record_id, by_record_id: no.id }],
    })
    await patient_record_satisfying_due_tos.tagAgain(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      existence: 'No',
      author,
      record_ids: [no.id],
    })

    return result
  },

  /*
    Inserts negative findings (value No) in one statement, then runs the after-insert step on them
    (patient_record_satisfying_due_tos.afterInsert), which tags them with the (no X) due_tos they
    satisfy. Throws on a finding that is positive or carries a priority or score.
  */
  async insertManyNegative(
    trx: TrxOrDbOrQueryCreator,
    { findings, ...common }: InsertNegativeInput,
  ): Promise<InsertResult> {
    if (findings.length === 0) {
      throw new Error('insertManyNegative requires at least one finding')
    }
    const findings_to_insert = findings.map((finding) => {
      const prepared = prepareFinding(common, finding)
      const existence = asExistence(prepared.value_snomed_concept)
      assertEquals(
        existence,
        'No',
        `insertManyNegative only inserts negative findings (value No), but ${prepared.specific_snomed_concept.name} has value ${
          prepared.value_snomed_concept?.name ?? 'null'
        }`,
      )
      assertEquals(
        prepared.existence,
        existence,
        `insertManyNegative got existence ${prepared.existence} for a finding with value ${prepared.value_snomed_concept?.name}`,
      )
      assert(
        !prepared.priority && prepared.score == null,
        `insertManyNegative does not take a priority or score, but ${prepared.specific_snomed_concept.name} has one, use insertOnePositive`,
      )

      return prepared
    })

    const query = insertSansDueTo(trx, { ...common, findings_to_insert, measurements_to_insert: [] })
    const result = await selectInsertResult(query, findings_to_insert)

    await patient_record_satisfying_due_tos.afterInsert(trx, {
      patient_id: common.patient_id,
      patient_encounter_id: common.patient_encounter_id,
      patient_age_determination: common.patient_age_determination,
      existence: 'No',
      author: { by_system: false, employment_id: common.employment_id, procedure_id: result.procedure_id },
      record_ids: result.records.map((record) => record.id),
    })

    return result
  },

  /*
    Inserts one positive finding, then runs the after-insert step on it
    (patient_record_satisfying_due_tos.afterInsert), which tags it with the due_tos live
    evaluation says it satisfies.
  */
  async insertOnePositive(
    trx: TrxOrDbOrQueryCreator,
    { finding, patient_age_determination, ...common }: InsertOnePositiveInput,
  ): Promise<InsertResult> {
    const prepared = prepareFinding(common, finding)
    if (isNegativeValue(prepared.value_snomed_concept)) {
      throw new Error(
        `insertOnePositive only inserts positive findings, but ${prepared.specific_snomed_concept.name} has value ${prepared.value_snomed_concept?.name}, use insertManyNegative`,
      )
    }

    const query = insertSansDueTo(trx, { ...common, findings_to_insert: [prepared], measurements_to_insert: [] })
    const result = await selectInsertResult(query, [prepared])

    await patient_record_satisfying_due_tos.afterInsert(trx, {
      patient_id: common.patient_id,
      patient_encounter_id: common.patient_encounter_id,
      patient_age_determination,
      existence: 'Yes',
      author: { by_system: false, employment_id: common.employment_id, procedure_id: result.procedure_id },
      record_ids: result.records.map((record) => record.id),
    })

    return result
  },

  // Inserts measurements, then runs the after-insert step on them, as insertOnePositive does
  async insertMeasurements(
    trx: TrxOrDbOrQueryCreator,
    { measurements, patient_age_determination, ...common }: InsertMeasurementsInput,
  ): Promise<InsertResult> {
    if (measurements.length === 0) {
      throw new Error('insertMeasurements requires at least one measurement')
    }
    const measurements_to_insert = measurements.map((measurement) => prepareMeasurement(common, measurement))

    const query = insertSansDueTo(trx, { ...common, findings_to_insert: [], measurements_to_insert })
    const result = await selectInsertResult(query, measurements_to_insert)

    await patient_record_satisfying_due_tos.afterInsert(trx, {
      patient_id: common.patient_id,
      patient_encounter_id: common.patient_encounter_id,
      patient_age_determination,
      existence: 'Yes',
      author: { by_system: false, employment_id: common.employment_id, procedure_id: result.procedure_id },
      record_ids: result.records.map((record) => record.id),
    })

    return result
  },

  /*
    Inserts a medication the patient says they take as the finding takingMedicationAsFinding turns
    it into, then runs the after-insert step on it as insertOnePositive does. Accepts the node or
    its (taking_medication ...) s-expression. See patient_findings_taking_medication.ts for how it
    is stored.

    A medication taken for a condition is related to the record of it: the one taken_for_record_id
    names, or else the most recent. The patient must be on record as having the condition, so
    record it first. That is a 400 otherwise, rather than a medication quietly related to nothing.

    So is a form, route, strength or dosage units the medication does not come in.
  */
  async insertTakingMedication(
    trx: TrxOrDbOrQueryCreator,
    { taking_medication, patient_age_determination, ...common }: InsertTakingMedicationInput,
  ): Promise<InsertResult> {
    const node: TakingMedicationNodeToInsert = isString(taking_medication)
      ? parseExpressionExpectingAtom(taking_medication, 'taking_medication')
      : taking_medication
    const { patient_id, patient_encounter_id } = common
    const { taken_for, taken_for_record_id } = node

    assertOr400(!taken_for_record_id || taken_for, `The record ${taken_for_record_id} was given without saying what the medication is taken for`)
    const taken_for_record = taken_for && await takenForRecord(trx, { patient_id, taken_for, record_id: taken_for_record_id })
    assertOr400(
      !taken_for || taken_for_record,
      `The patient has no record of ${taken_for?.snomed_concept.name} for a medication to be taken for`,
    )

    const { finding, schedule_ids } = takingMedicationAsFinding(await consistentWithSnomed(trx, node))
    const prepared: PreparedFinding = {
      patient_id,
      patient_encounter_id,
      record_id: node.id || generateUUID(),
      ...finding,
      priority: undefined,
      score: undefined,
    }
    const relations = compact([
      taken_for_record && { relationship: DUE_TO, source_id: prepared.record_id, destination_id: taken_for_record.id },
      // The schedules are in the order they are taken, so each temporally follows the one before
      ...schedule_ids.slice(1).map((source_id, index) => ({ relationship: TEMPORALLY_FOLLOWS, source_id, destination_id: schedule_ids[index] })),
    ]).map((relation) => ({ id: generateUUID(), ...relation }))

    const query = insertSansDueTo(trx, { ...common, findings_to_insert: [prepared], measurements_to_insert: [] })
      .with(
        'inserting_medication',
        (qb) => qb.insertInto('patient_medications').values({ id: prepared.record_id, medication_id: node.medication.medication_id }),
      )
      .with(
        'inserting_medication_relation_records',
        (qb) =>
          relations.length
            ? qb.insertInto('patient_records').values(relations.map(({ id, relationship }) => ({
              id,
              patient_id,
              patient_encounter_id,
              root_snomed_concept_id: RELATIONSHIP.id,
              specific_snomed_concept_id: relationship.id,
            })))
            : blankSelection(qb),
      )
      .with(
        'inserting_medication_relations',
        (qb) =>
          relations.length
            ? qb.insertInto('patient_record_relations').values(relations.map(({ id, source_id, destination_id }) => ({ id, source_id, destination_id })))
            : blankSelection(qb),
      )
    // Every CTE above runs whether or not it is read, so reading the procedure is enough
    const { procedure_id } = await query.selectFrom('procedure_record').select('procedure_record.id as procedure_id').executeTakeFirstOrThrow()

    await patient_record_satisfying_due_tos.afterInsert(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      existence: 'Yes',
      author: { by_system: false, employment_id: common.employment_id, procedure_id },
      record_ids: [prepared.record_id],
    })

    return { procedure_id, records: [insertedRecord(prepared)] }
  },

  /*
    Inserts any mix of findings and measurements by dispatching to insertManyNegative (one
    statement for every negative finding), insertMeasurements (one statement) and
    insertOnePositive (one statement per positive finding), then merges the results. The negative
    findings are inserted before the rest, so a positive finding in the same call is the later
    answer. Medications the patient takes are not taken: insert those with insertTakingMedication.

    Prefer calling the precise method when the kind of record is known up front: a large batch
    of positive findings here silently becomes one statement per finding.

    Whenever that is more than one statement the procedure is resolved first, once, and every
    statement is linked to it. A single statement gets the caller's procedure as it is.

    The statements are not atomic with each other unless `trx` is a transaction, as it is in a
    request (backend/postHandler.ts), so a caller passing a plain `db` that fails part way is left
    with the statements that completed.
  */
  async insertMany(
    trx: TrxOrDbOrQueryCreator,
    { findings, measurements = [], procedure, ...common }: FindingsInsert,
  ) {
    if (findings.length === 0 && measurements.length === 0) {
      throw new Error('insertMany requires at least one finding or measurement')
    }

    findings.forEach(assertNotTakingMedication)

    // Each finding gets its id now, to find its result among the others and keep submission order
    const finding_nodes = findings.map((finding) => {
      const node: FindingNodeToInsert = isString(finding) ? parseWithSchema(finding, insertable_finding_base) : finding
      return { ...node, id: node.id || generateUUID() }
    })
    const negatives: NegativeFindingToInsert[] = []
    const positives: FindingNodeToInsert[] = []
    for (const node of finding_nodes) {
      if (isNegativeFinding(node)) negatives.push(node)
      else positives.push(node)
    }

    const statements = (negatives.length ? 1 : 0) + (measurements.length ? 1 : 0) + positives.length
    const shared = statements > 1
      ? await patient_procedures.ensureForWorkflowStep(trx, {
        patient_id: common.patient_id,
        patient_encounter_id: common.patient_encounter_id,
        employment_id: common.employment_id,
        procedure,
      })
      : null
    const insert_with = { ...common, procedure: shared ?? procedure }

    // The Nos go in first, so a Yes in the same submission contradicts them (and marks them OBSOLETE)
    const negative_result = negatives.length ? await patient_findings.insertManyNegative(trx, { ...insert_with, findings: negatives }) : null
    const [measurements_result, positive_results] = await Promise.all([
      measurements.length ? patient_findings.insertMeasurements(trx, { ...insert_with, measurements }) : null,
      pMap(positives, (finding) => patient_findings.insertOnePositive(trx, { ...insert_with, finding })),
    ])

    const results = compact([negative_result, measurements_result, ...positive_results])
    const first_result = results.find(() => true)
    assert(first_result)
    const { procedure_id } = first_result
    assert(results.every((result) => result.procedure_id === procedure_id), 'Every record is expected to be inserted under the same procedure')

    const finding_results = new Map(
      [negative_result, ...positive_results].flatMap((result) => result?.records ?? []).map((
        record,
      ) => [record.id, record]),
    )
    return {
      success: true as const,
      procedure_id,
      findings: finding_nodes.map(({ id }) => {
        const record = finding_results.get(id)
        assert(record, `No result for the finding ${id}`)
        return record
      }),
      measurements: measurements_result?.records ?? [],
    }
  },
  QUALIFIERS_BY_EXISTENCE: {
    Yes: YES_QUALIFIER,
    No: NO_QUALIFIER,
    Unknown: UNKNOWN_QUALIFIER,
  },
})
