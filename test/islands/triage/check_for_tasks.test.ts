import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { withExistingRecords, withoutRecord } from '../../../islands/triage/check_for_tasks.ts'
import { followUpItems } from '../../../islands/FollowUps/FollowUpGroups.tsx'
import { FollowUpGroup } from '../../../islands/WarningSigns/follow_ups.ts'
import { FindingToCheckFor } from '../../../types.ts'

const check_for = (name: string, existing_record: FindingToCheckFor['existing_record'] = null): FindingToCheckFor => ({
  s_expression: `(clinical_finding (snomed_concept "${name}" "finding"))`,
  name,
  task_ids: ['Check for anaphylaxis'],
  predefined_attributes: [],
  relevant_qualifiers: [],
  onset_required: false,
  existing_record,
})

const anaphylaxis = (...findings: FindingToCheckFor[]): FollowUpGroup => ({
  key: 'anaphylaxis',
  due_to: { s_expression: '(diagnosis (snomed_concept "Anaphylaxis" "disorder") possible)', display: 'Anaphylaxis' },
  findings_to_check_for: findings,
})

describe('islands/triage/check_for_tasks.ts', () => {
  describe('withExistingRecords', () => {
    it('gives each finding the record the backend answered it with, whatever existence it has', () => {
      const groups = [anaphylaxis(check_for('Dizziness'), check_for('Collapse'), check_for('Cough'))]
      const updated = withExistingRecords(groups, [
        { id: 'no-dizziness', s_expression: check_for('Dizziness').s_expression, existence: 'No' },
        { id: 'collapse', s_expression: check_for('Collapse').s_expression, existence: 'Yes' },
      ])
      assertEquals(updated[0].findings_to_check_for.map((finding) => finding.existing_record), [
        { id: 'no-dizziness', s_expression: check_for('Dizziness').s_expression, existence: 'No' },
        { id: 'collapse', s_expression: check_for('Collapse').s_expression, existence: 'Yes' },
        null,
      ])
    })

    it('matches the finding however the s_expression is written', () => {
      const groups = [anaphylaxis(check_for('Dizziness'))]
      const updated = withExistingRecords(groups, [
        { id: 'no-dizziness', s_expression: '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Dizziness" "finding"))', existence: 'No' },
      ])
      assertEquals(updated[0].findings_to_check_for[0].existing_record?.id, 'no-dizziness')
    })
  })

  describe('withoutRecord', () => {
    it('forgets a record entered in error, so its finding is unanswered again', () => {
      const yes = { id: 'dizziness', s_expression: check_for('Dizziness').s_expression, existence: 'Yes' as const }
      const groups = [anaphylaxis(check_for('Dizziness', yes), check_for('Collapse'))]
      const updated = withoutRecord(groups, 'dizziness')
      assertEquals(updated[0].findings_to_check_for.map((finding) => finding.existing_record), [null, null])
    })
  })
})

describe('islands/FollowUps/FollowUpGroups.tsx', () => {
  describe('followUpItems', () => {
    it('disables every checkbox while the answers are being saved', () => {
      const group = anaphylaxis(
        check_for('Dizziness'),
        check_for('Collapse', { id: 'no-collapse', s_expression: check_for('Collapse').s_expression, existence: 'No' }),
      )
      assertEquals(followUpItems(group, [], { disabled: true }).map((item) => item.disabled), [true, true])
      assertEquals(followUpItems(group, [], { disabled: false }).map((item) => item.disabled), [false, false])
    })
  })
})
