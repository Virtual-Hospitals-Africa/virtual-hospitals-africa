import { TrxOrDbOrQueryCreator } from '../../types.ts'
import { buildExpression } from './s_expression.ts'
import { literalString } from '../helpers.ts'
import { Lang, MeasurementComparison, QueryableEvidenceNode } from '../../shared/s_expression_schemas.ts'
import { evaluateEvidence, type EvaluationResult, evidenceKey } from './rules_with_evidence.ts'

export type EvidenceNode = Lang['finding' | 'evaluation' | 'diagnosis' | 'condition'] | MeasurementComparison

export function* allEvidenceToLookFor(node: QueryableEvidenceNode): Generator<EvidenceNode> {
  switch (node.atom) {
    case 'finding':
    case 'evaluation':
    case 'diagnosis':
    case 'condition':
      yield node
      break
    case '<':
    case '<=':
    case '=':
    case '>':
    case '>=':
      if (node.type === 'measurement') {
        yield node
      }
      break
    case 'or':
    case 'and':
    case 'any2':
      for (const expression of node.expressions) {
        yield* allEvidenceToLookFor(expression)
      }
      break
    default:
      throw new Error(`Not supported ${node.atom}`)
  }
}

export function* allPositiveEvidenceToLookFor(node: QueryableEvidenceNode): Generator<EvidenceNode> {
  for (const evidence of allEvidenceToLookFor(node)) {
    if ('existence' in evidence && evidence.existence === 'No') {
      yield { ...evidence, existence: 'Yes', value_snomed_concept: null }
    } else if (evidence.atom === 'condition' && evidence.negative) {
      // The question the nurse must be able to answer is whether the condition is present
      yield { ...evidence, negative: false }
    } else {
      yield evidence
    }
  }
}

export const s_expression_evidence = {
  /*
    Evaluates `node` live for the patient. One round trip finds the records satisfying each of its
    leaves (buildExpression); those rows are then combined by the same evaluator that combines a
    rule's tags (rules_with_evidence.evaluateEvidence), so and/or/any2 mean one thing everywhere.
    Time-ago comparisons are not looked up, so they are never satisfied here.
  */
  async evaluate(
    trx: TrxOrDbOrQueryCreator,
    patient: { patient_id: string; patient_encounter_id?: string | null },
    node: QueryableEvidenceNode,
  ): Promise<EvaluationResult> {
    const leaves = new Map<string, EvidenceNode>()
    for (const leaf of allEvidenceToLookFor(node)) {
      const key = evidenceKey(leaf)
      if (!leaves.has(key)) leaves.set(key, leaf)
    }

    const lookups = [...leaves].map(([key, leaf]) =>
      trx.selectFrom(buildExpression(trx, patient, leaf).as('sub'))
        .select([literalString(key).as('s_expression'), 'sub.id as patient_record_id'])
    )
    const evidence = lookups.length ? await lookups.reduce((all, one) => all.unionAll(one)).execute() : []

    return evaluateEvidence(node, evidence)
  },
}
