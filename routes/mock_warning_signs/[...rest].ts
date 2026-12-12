import { EMPTY_RULES_DRY_RUN } from '../../islands/WarningSigns/follow_ups.ts'

/*
  Stubs for routes/mock_warning_signs.tsx: every save (clinical_finding, mark_as_error,
  none_of_the_above_findings, findings/[finding_id]/resolved) succeeds without recording
  anything, and the rules dry run finds nothing to follow up.
*/
export const handler = {
  GET() {
    return Response.json(EMPTY_RULES_DRY_RUN)
  },
  POST() {
    return Response.json({ success: true })
  },
}
