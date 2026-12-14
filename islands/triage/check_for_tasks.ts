import { FindingToCheckFor } from '../../types.ts'
import { FollowUpGroup } from '../WarningSigns/follow_ups.ts'
import { parseSExpressionAsInsertableFinding } from '../../shared/parseSExpressionAsInsertableFinding.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'

type ExistingRecord = NonNullable<FindingToCheckFor['existing_record']>

function normalized(s_expression: string): string {
  return inverseSExpression(parseSExpressionAsInsertableFinding(s_expression))
}

function mapFindings(groups: FollowUpGroup[], f: (finding: FindingToCheckFor) => FindingToCheckFor): FollowUpGroup[] {
  return groups.map((group) => ({ ...group, findings_to_check_for: group.findings_to_check_for.map(f) }))
}

/*
  Each finding given the record now answering it, by the finding's s_expression: a Yes saved
  from the finding modal, or what "None of the above" recorded or found already recorded.
  A finding then counts as answered by its record, and a later answer alters that record.
*/
export function withExistingRecords(groups: FollowUpGroup[], records: ExistingRecord[]): FollowUpGroup[] {
  const by_s_expression = new Map(records.map((record) => [normalized(record.s_expression), record]))
  return mapFindings(groups, (finding) => {
    const record = by_s_expression.get(normalized(finding.s_expression))
    return record ? { ...finding, existing_record: record } : finding
  })
}

// A record entered in error no longer answers its finding
export function withoutRecord(groups: FollowUpGroup[], record_id: string): FollowUpGroup[] {
  return mapFindings(groups, (finding) => finding.existing_record?.id === record_id ? { ...finding, existing_record: null } : finding)
}
