import z from 'zod'
import { sExpressionsZodValidator } from './s_expression.ts'
import { insertable_finding_base } from './s_expression_schemas.ts'
import { task_description_validator } from './tasks.ts'

export type NoneOfTheAboveFindingsPostBody = z.input<typeof NoneOfTheAboveFindingsSchema>

/*
  s_expressions is a lisp array of positive findings, e.g. ((finding ...) (finding ...)).
  The backend records each as a negative finding, so the client sends the findings as
  they were listed to check for rather than negating them itself.
*/
export const NoneOfTheAboveFindingsSchema = z.object({
  task_description: task_description_validator,
  s_expressions: sExpressionsZodValidator(insertable_finding_base),
})

export type NoneOfTheAboveFindingsResponse = {
  success: true
  // The negative findings recorded
  records: { id: string; s_expression: string }[]
  // The findings skipped as already recorded this encounter, with the record answering each
  already_recorded: { id: string; s_expression: string; existence: 'Yes' | 'No' }[]
}
