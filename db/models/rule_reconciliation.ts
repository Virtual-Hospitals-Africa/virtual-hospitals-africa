import { assert } from 'std/assert/assert.ts'
import { AgeDetermination, ApplicableRule, TrxOrDb } from '../../types.ts'
import { CERTAINTY_QUALIFIER_TO_CONCEPT } from '../../shared/diagnosis.ts'
import { DIAGNOSIS, DUE_TO, EVIDENCE_OF_CONTEXTUAL_QUALIFIER, OBSOLETE, RELATIONSHIP, RESOLVED } from '../../shared/snomed_concepts.ts'
import { rules_with_evidence } from './rules_with_evidence.ts'
import { additional_tasks } from './additional_tasks.ts'
import { system_priority_evaluations } from './system_priority_evaluations.ts'
import { system_diagnosis_rules } from './system_diagnosis_rules.ts'
import { isDiagnosisRule } from './rule_effects.ts'
import { markAltered, markEnteredInError } from './patient_records_base.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { groupBy } from '../../util/groupBy.ts'
import { exists } from '../../util/exists.ts'
import uniq from '../../util/uniq.ts'
import generateUUID, { isUUID } from '../../util/uuid.ts'
import { patient_evaluation_scores } from './patient_evaluation_scores.ts'

// What the system did by rule on a record: a diagnosis, task or priority, with the rule that did it
type Effect = {
  id: string
  rule_id: string
  root_snomed_concept_id: string
  specific_snomed_concept_id: string
  value_snomed_concept_id: string | null
}

// A round cannot loop on itself (each only invalidates still-valid effects), so this only guards against a bug
const MAX_ROUNDS = 20

/*
  The still-valid evaluations the system made by an s_expression rule (diagnoses via EVIDENCE_OF,
  tasks and priorities via DUE_TO) citing any of the records. Markers are left out: they fall with
  the record they cite, in the retraction itself, as they have no rule to re-run.
*/
function effectsCiting(trx: TrxOrDb, { patient_id, record_ids }: { patient_id: string; record_ids: string[] }): Promise<Effect[]> {
  return trx.selectFrom('patient_record_relations')
    .innerJoin('patient_records as relation', 'relation.id', 'patient_record_relations.id')
    .innerJoin('patient_evaluations', 'patient_evaluations.id', 'patient_record_relations.source_id')
    .innerJoin('patient_records as effect', 'effect.id', 'patient_evaluations.id')
    .innerJoin('patient_records_still_valid', 'patient_records_still_valid.id', 'patient_evaluations.id')
    .where('patient_record_relations.destination_id', 'in', record_ids)
    .where('relation.specific_snomed_concept_id', 'in', [EVIDENCE_OF_CONTEXTUAL_QUALIFIER.id, DUE_TO.id])
    .where('patient_evaluations.by_system', '=', true)
    .where('patient_evaluations.rule_id', 'is not', null)
    .where('effect.patient_id', '=', patient_id)
    .where('effect.specific_snomed_concept_id', 'not in', [OBSOLETE.id, RESOLVED.id])
    // Only what an s_expression rule did can be re-run. Others, as SATS 2023's triage levels, are left as they are.
    .where((eb) =>
      eb.or([
        eb.exists(eb.selectFrom('tasks').whereRef('tasks.id', '=', 'patient_evaluations.rule_id').select('tasks.id')),
        eb.exists(
          eb.selectFrom('system_priority_evaluations')
            .whereRef('system_priority_evaluations.id', '=', 'patient_evaluations.rule_id')
            .select('system_priority_evaluations.id'),
        ),
        eb.exists(
          eb.selectFrom('system_diagnosis_rules')
            .whereRef('system_diagnosis_rules.id', '=', 'patient_evaluations.rule_id')
            .select('system_diagnosis_rules.id'),
        ),
      ])
    )
    .select([
      'patient_evaluations.id',
      'patient_evaluations.rule_id',
      'effect.root_snomed_concept_id',
      'effect.specific_snomed_concept_id',
      'effect.value_snomed_concept_id',
    ])
    .distinct()
    .execute()
    .then((rows) => rows.map((row) => ({ ...row, rule_id: exists(row.rule_id) })))
}

/*
  The records the retracted records had marked OBSOLETE or RESOLVED. Those markers fell with
  the retraction, so the records count as evidence again and the rules on them are re-run.
*/
async function recordsNoLongerMarked(trx: TrxOrDb, { patient_id, record_ids }: { patient_id: string; record_ids: string[] }): Promise<string[]> {
  const rows = await trx.selectFrom('patient_record_relations')
    .innerJoin('patient_records as relation', 'relation.id', 'patient_record_relations.id')
    .innerJoin('patient_evaluations', 'patient_evaluations.id', 'patient_record_relations.source_id')
    .innerJoin('patient_records as marker', 'marker.id', 'patient_evaluations.id')
    .where('patient_record_relations.destination_id', 'in', record_ids)
    .where('relation.specific_snomed_concept_id', '=', DUE_TO.id)
    .where('marker.patient_id', '=', patient_id)
    .where('marker.specific_snomed_concept_id', 'in', [OBSOLETE.id, RESOLVED.id])
    .where('patient_evaluations.evaluates_record_id', 'is not', null)
    .select('patient_evaluations.evaluates_record_id')
    .distinct()
    .execute()
  return rows.map((row) => exists(row.evaluates_record_id))
}

// The rules on the due_tos the records are tagged with, whatever the records' validity now
async function rulesOnTagsOf(trx: TrxOrDb, record_ids: string[]): Promise<string[]> {
  const rows = await trx.selectFrom('patient_record_satisfying_due_tos')
    .innerJoin('rule_due_to', 'rule_due_to.due_to_id', 'patient_record_satisfying_due_tos.due_to_id')
    .where('patient_record_satisfying_due_tos.patient_record_id', 'in', record_ids)
    .select('rule_due_to.rule_id')
    .distinct()
    .execute()
  return rows.map((row) => row.rule_id)
}

/*
  The applicable rules that still support the effect, or none. A task or priority is supported
  by its own rule. A diagnosis is supported by any rule diagnosing the same concept at the same
  certainty, so a diagnosis two rules both make survives losing one of them.
*/
function supportingRules(effect: Effect, applicable_rules: ApplicableRule[]): ApplicableRule[] {
  if (effect.root_snomed_concept_id !== DIAGNOSIS.id) {
    return applicable_rules.filter((rule) => rule.id === effect.rule_id)
  }
  return applicable_rules.filter(isDiagnosisRule).filter((rule) =>
    rule.rule_effect.snomed_concept.id === effect.specific_snomed_concept_id &&
    CERTAINTY_QUALIFIER_TO_CONCEPT[rule.rule_effect.certainty].id === effect.value_snomed_concept_id
  )
}

// Relates a kept effect to the records that support it now, those it is not related to already
async function relateToSupport(
  trx: TrxOrDb,
  { patient_id, patient_encounter_id }: { patient_id: string; patient_encounter_id: string },
  kept: { effect: Effect; record_ids: string[] }[],
): Promise<void> {
  if (arrayIsEmpty(kept)) return
  const already_related = await trx.selectFrom('patient_record_relations')
    .where('patient_record_relations.source_id', 'in', kept.map(({ effect }) => effect.id))
    .select(['patient_record_relations.source_id', 'patient_record_relations.destination_id'])
    .execute()
  const related = new Set(already_related.map((row) => `${row.source_id} ${row.destination_id}`))

  const relations = kept.flatMap(({ effect, record_ids }) =>
    uniq(record_ids).filter((record_id) => isUUID(record_id) && !related.has(`${effect.id} ${record_id}`)).map((record_id) => ({
      id: generateUUID(),
      source_id: effect.id,
      destination_id: record_id,
      relation_concept_id: effect.root_snomed_concept_id === DIAGNOSIS.id ? EVIDENCE_OF_CONTEXTUAL_QUALIFIER.id : DUE_TO.id,
    }))
  )
  if (arrayIsEmpty(relations)) return

  await trx.with('inserting_relation_records', (qb) =>
    qb.insertInto('patient_records').values(relations.map(({ id, relation_concept_id }) => ({
      id,
      patient_id,
      patient_encounter_id,
      root_snomed_concept_id: RELATIONSHIP.id,
      specific_snomed_concept_id: relation_concept_id,
    }))))
    .insertInto('patient_record_relations')
    .values(relations.map(({ id, source_id, destination_id }) => ({ id, source_id, destination_id })))
    .execute()
}

export const rule_reconciliation = {
  /*
    Marks records entered in error, inserts what replaces them (if anything), then reconciles what
    the system did on the retracted records. Retracting first means the replacements are not
    taken to supersede records that are already gone; reconciling last means a rule the
    replacements still support keeps its effect.
  */
  async enterInError<T = undefined>(
    trx: TrxOrDb,
    { patient_age_determination, ...opts }: Parameters<typeof markEnteredInError>[1] & {
      patient_age_determination: AgeDetermination | null
    },
    insertReplacements?: () => Promise<T>,
  ): Promise<T | undefined> {
    if (!arrayIsEmpty(opts.altered_record_ids)) await markEnteredInError(trx, opts)
    const replaced = await insertReplacements?.()
    if (!arrayIsEmpty(opts.altered_record_ids)) {
      await rule_reconciliation.reconcileAfterRetraction(trx, {
        patient_id: opts.patient_id,
        patient_encounter_id: opts.patient_encounter_id,
        patient_age_determination,
        retracted_record_ids: opts.altered_record_ids,
      })
    }
    return replaced
  },

  /*
    Once records are retracted (entered in error or altered), what the system did by rule on them
    is reconciled with what the rules say now, changing only what has changed. Run in the
    retraction's own transaction, after any record replacing the retracted one is inserted, so the
    patient never sees an effect the rules no longer support. In rounds:
      1. The effects citing the retracted records, and the rules to re-run: those rules, the
         rules on the retracted records' tags, and the rules on the tags of records whose markers
         fell with the retraction (a No that counts again can make a rule needing it apply).
      2. Those rules evaluated once against the patient's evidence as it stands.
      3. An effect still supported is kept, and related to the records that support it now; one
         that is not is ALTERED by the system, attributed to its rule.
      4. The rules that apply have their effects inserted the usual way, so what is present
         (including what was kept) is not inserted again.
    An effect invalidated in a round is itself retracted, so the next round reconciles what was
    done on it, as a task due to a diagnosis that has fallen.
  */
  async reconcileAfterRetraction(
    trx: TrxOrDb,
    { patient_id, patient_encounter_id, patient_age_determination, retracted_record_ids }: {
      patient_id: string
      patient_encounter_id: string
      patient_age_determination: AgeDetermination | null
      retracted_record_ids: string[]
    },
  ): Promise<string[]> {
    const patient = { patient_id, patient_encounter_id }
    const messages: string[] = []
    let retracted = retracted_record_ids

    // SATS is not an s-expression rule, so its TEWS total is recomputed apart from the rounds below
    if (patient_age_determination) {
      const tews = await patient_evaluation_scores.recomputeTEWSTotalAfterRetraction(trx, {
        ...patient,
        patient_age_determination,
        retracted_record_ids,
      })
      if (tews) messages.push(tews)
    }

    for (let round = 0; !arrayIsEmpty(retracted); round++) {
      assert(round < MAX_ROUNDS, `Reconciling after retracting ${retracted_record_ids.join(', ')} did not settle`)

      const [effects, no_longer_marked] = await Promise.all([
        effectsCiting(trx, { patient_id, record_ids: retracted }),
        recordsNoLongerMarked(trx, { patient_id, record_ids: retracted }),
      ])

      // Without an age no rule can be evaluated, so what the system did is left as it is
      if (!patient_age_determination) {
        messages.push(`Skipped: no age determination to re-run the rules on ${retracted.join(', ')}`)
        break
      }

      const rule_ids = uniq([
        ...effects.map((effect) => effect.rule_id),
        ...await rulesOnTagsOf(trx, [...retracted, ...no_longer_marked]),
      ])
      if (arrayIsEmpty(rule_ids)) break

      const applicable_rules = await rules_with_evidence.getApplicable(trx, { ...patient, patient_age_determination, rule_ids })

      const kept: { effect: Effect; record_ids: string[] }[] = []
      const fallen: Effect[] = []
      for (const effect of effects) {
        const supporting = supportingRules(effect, applicable_rules)
        if (arrayIsEmpty(supporting)) fallen.push(effect)
        else kept.push({ effect, record_ids: supporting.flatMap((rule) => rule.matching_finding_ids) })
      }

      await relateToSupport(trx, patient, kept)
      for (const [rule_id, effects_of_rule] of groupBy(fallen, (effect) => effect.rule_id)) {
        await markAltered(trx, { ...patient, by_system: true, rule_id, altered_record_ids: effects_of_rule.map((effect) => effect.id) })
      }

      const input = { ...patient, patient_age_determination }
      messages.push(
        `Kept ${kept.length}, invalidated ${fallen.length} effect(s) of the rules on ${retracted.join(', ')}`,
        await additional_tasks.insertForRules(trx, patient, applicable_rules),
        await system_priority_evaluations.insertForRules(trx, patient, applicable_rules),
        ...(await system_diagnosis_rules.insertPositiveDiagnoses(trx, input, applicable_rules))
          .filter((diagnosis) => diagnosis.result === 'inserted')
          .map((diagnosis) => `Inserted ${diagnosis.certainty} ${diagnosis.specific_snomed_concept.name} ${diagnosis.record_id}`),
      )

      retracted = fallen.map((effect) => effect.id)
    }

    return messages
  },
}
