import { sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import { certaintyOf, diagnosisToEvaluation } from '../../shared/diagnosis.ts'
import { formatRecord, snomedConceptDisplay } from '../../shared/patient_records.ts'
import { DIAGNOSIS, EVIDENCE_OF_CONTEXTUAL_QUALIFIER, RELATIONSHIP } from '../../shared/snomed_concepts.ts'
import type {
  AgeDetermination,
  RenderedDiagnosisWithHistory,
  RenderedEvaluationRelativeToHealthWorker,
  RenderedPatientEncounter,
  TrxOrDb,
  TrxOrDbOrQueryCreator,
} from '../../types.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { groupBy } from '../../util/groupBy.ts'
import sortBy from '../../util/sortBy.ts'
import generateUUID from '../../util/uuid.ts'
import { blankSelection, success_true } from '../helpers.ts'
import { events } from './events.ts'
import { patient_evaluations } from './patient_evaluations.ts'
import { patient_record_providers } from './patient_record_providers.ts'
import { patient_record_satisfying_due_tos } from './patient_record_satisfying_due_tos.ts'
import { MarkerAuthor } from './patient_records_base.ts'

export type InsertedDiagnosis = {
  record_id: string
  specific_snomed_concept_id: string
  value_snomed_concept_id: string
}

// Relations are named as they display
const EVIDENCE_OF_DISPLAY = snomedConceptDisplay(EVIDENCE_OF_CONTEXTUAL_QUALIFIER.name)

function withHistory(
  [current, ...superseded]: [RenderedEvaluationRelativeToHealthWorker, ...RenderedEvaluationRelativeToHealthWorker[]],
  still_valid_record_ids: Set<string>,
): RenderedDiagnosisWithHistory {
  const certainty = certaintyOf(current)
  return {
    current,
    certainty,
    history: [current, ...superseded],
    previous_certainty: superseded.map(certaintyOf).find((superseded_certainty) => superseded_certainty !== certainty) ?? null,
    evidence: current.destination_relations.filter((relation) => relation.relation_name === EVIDENCE_OF_DISPLAY && still_valid_record_ids.has(relation.id)),
  }
}

async function stillValid(trx: TrxOrDbOrQueryCreator, record_ids: string[]): Promise<Set<string>> {
  if (arrayIsEmpty(record_ids)) return new Set()
  const rows = await trx.selectFrom('patient_records_still_valid').where('id', 'in', record_ids).select('id').execute()
  return new Set(rows.map(({ id }) => id))
}

export const diagnoses = {
  // A diagnosis with the records given as evidence of it, whether made by a rule or by a health worker
  async insertOne(
    trx: TrxOrDb,
    { patient_id, patient_encounter_id, patient_age_determination, diagnosis_node, evidence_record_ids, author }: {
      patient_id: string
      patient_encounter_id: string
      patient_age_determination: AgeDetermination
      diagnosis_node: ReturnType<typeof diagnosisToEvaluation>
      evidence_record_ids: string[]
      author: MarkerAuthor
    },
  ): Promise<InsertedDiagnosis> {
    assert(diagnosis_node.value_snomed_concept)
    const evaluation_id = generateUUID()
    const relations = evidence_record_ids.map((record_id) => ({
      id: generateUUID(),
      source_id: evaluation_id,
      destination_id: record_id,
    }))

    const inserted = await patient_evaluations.insertOneNestedQuery(trx, {
      evaluation_id,
      patient_id,
      patient_encounter_id,
      evaluation: diagnosis_node,
      ...(author.by_system ? { by_system: true, rule_id: author.rule_id } : { employment_id: author.employment_id, procedure_id: author.procedure_id }),
    })
      .with(
        'inserting_relation_patient_records',
        (qb) =>
          relations.length
            ? qb.insertInto('patient_records').values(relations.map(({ id }) => ({
              id,
              patient_id,
              patient_encounter_id,
              root_snomed_concept_id: RELATIONSHIP.id,
              specific_snomed_concept_id: EVIDENCE_OF_CONTEXTUAL_QUALIFIER.id,
            })))
            : blankSelection(qb),
      ).with(
        'inserting_relations',
        (qb) => relations.length ? qb.insertInto('patient_record_relations').values(relations) : blankSelection(qb),
      )
      .selectFrom('inserting_records')
      .select((eb) => [
        success_true,
        'inserting_records.id as record_id',
        'inserting_records.specific_snomed_concept_id',
        eb.ref('inserting_records.value_snomed_concept_id').$notNull().as('value_snomed_concept_id'),
      ]).executeTakeFirstOrThrow()

    // Before EvaluationAdded is processed, so its listeners read the diagnosis's tags
    await patient_record_satisfying_due_tos.afterInsert(trx, {
      patient_id,
      patient_encounter_id,
      patient_age_determination,
      existence: 'Yes',
      author,
      record_ids: [inserted.record_id],
    })

    await events.insert(
      trx,
      {
        type: 'EvaluationAdded',
        data: {
          patient_id,
          patient_encounter_id,
          patient_age_determination,
          record_id: evaluation_id,
        },
      },
    )

    assert(inserted.value_snomed_concept_id)
    return inserted
  },
  // Each concept diagnosed this encounter, in the order first diagnosed, as it stands and as it stood before
  async getWithHistory(
    trx: TrxOrDbOrQueryCreator,
    { encounter, health_worker_id }: {
      encounter: RenderedPatientEncounter
      health_worker_id: string
    },
  ): Promise<RenderedDiagnosisWithHistory[]> {
    const records = await patient_evaluations.findAll(trx, {
      patient_id: encounter.patient.id,
      patient_encounter_id: encounter.patient_encounter_id,
      root_snomed_concept_id: DIAGNOSIS.id,
    }).then((records) => patient_record_providers.hydrateIntermediateRecords(trx, { records, health_worker_id, encounter }))

    const still_valid = await stillValid(trx, records.flatMap((record) => record.destination_relations.map(({ id }) => id)))
    const oldest_first = sortBy(records, (record) => new Date(record.created_at).getTime(), 'id')
    const by_concept = groupBy(oldest_first, 'specific_snomed_concept_id')

    return [...by_concept.values()].map(([first, ...later]) => {
      const [current, ...superseded] = [...later.toReversed(), first]
      assert(current)
      return withHistory([current, ...superseded], still_valid)
    })
  },
  // Whether the records are all still-valid ones of the patient's
  async canBeEvidence(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, record_ids }: { patient_id: string; record_ids: string[] },
  ): Promise<boolean> {
    if (arrayIsEmpty(record_ids)) return true
    const rows = await trx.selectFrom('patient_records')
      .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_records.id')
      .where('patient_records.patient_id', '=', patient_id)
      .where('patient_records.id', 'in', record_ids)
      .select('patient_records.id')
      .execute()
    const found = new Set(rows.map(({ id }) => id))
    return record_ids.every((id) => found.has(id))
  },
  async get(
    trx: TrxOrDbOrQueryCreator,
    { encounter, health_worker_id }: {
      encounter: RenderedPatientEncounter
      health_worker_id: string
    },
  ): Promise<RenderedEvaluationRelativeToHealthWorker[]> {
    const diagnoses = await trx.with('ranked_diagnoses', () =>
      patient_evaluations.searchQuery(
        trx,
        {
          patient_id: encounter.patient.id,
          patient_encounter_id: encounter.patient_encounter_id,
          root_snomed_concept_id: DIAGNOSIS.id,
        },
      )
        .select(
          sql`ROW_NUMBER() OVER (PARTITION BY patient_records_aggregated.specific_snomed_concept_id ORDER BY patient_records_aggregated.created_at DESC)`
            .as('rank'),
        ))
      .selectFrom('ranked_diagnoses')
      .where('ranked_diagnoses.rank', '=', 1)
      .selectAll('ranked_diagnoses')
      .execute()

    return patient_record_providers.hydrateIntermediateRecords(trx, {
      records: diagnoses.map(formatRecord),
      health_worker_id,
      encounter,
    })
  },
}
