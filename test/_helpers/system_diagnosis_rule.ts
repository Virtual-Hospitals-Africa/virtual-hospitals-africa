import { TrxOrDb } from '../../types.ts'

/*
  Evaluations made by the system must name the rule that made them. For tests that insert
  a system diagnosis directly rather than by running the rules, any seeded rule will do.
*/
export async function anySystemDiagnosisRuleId(trx: TrxOrDb): Promise<string> {
  const rule = await trx.selectFrom('system_diagnosis_rules')
    .select('id')
    .orderBy('id')
    .limit(1)
    .executeTakeFirstOrThrow()
  return rule.id
}
