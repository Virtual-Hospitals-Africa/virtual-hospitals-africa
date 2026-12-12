import { RESOLVED, OBSOLETE } from '../../shared/snomed_concepts.ts'
import { TrxOrDbOrQueryCreator } from '../../types.ts'

import { base, identity } from './_base.ts'


export const patient_record_satisfying_due_tos = base({
  top_level_table: 'patient_record_satisfying_due_tos',
  baseQuery(trx: TrxOrDbOrQueryCreator, { patient_id, patient_encounter_id }: {
    patient_id: string
    patient_encounter_id: string
  }) {
    return trx
      .selectFrom('patient_record_satisfying_due_tos')
      .innerJoin('patient_records_aggregated', 'patient_records_aggregated.id', 'patient_record_satisfying_due_tos.patient_record_id')
      .innerJoin('patient_records_still_valid', 'patient_records_aggregated.id', 'patient_records_still_valid.id')
      .innerJoin('due_to', 'due_to.id', 'patient_record_satisfying_due_tos.due_to_id')
      .where('patient_records_aggregated.patient_id', '=', patient_id)
      .where(eb => 
        eb.or([
          eb('due_to.history', '=', 'ever'),
          eb.and([
            eb('due_to.history', '=', 'this_encounter'),
            eb('patient_records_aggregated.patient_encounter_id', '=', patient_encounter_id)
          ]),
          eb.and([
            eb('due_to.history', '=', 'active'),
            eb.not(
              eb.exists(
                trx.selectFrom('patient_evaluations')
                  .innerJoin('patient_records as resolved_records', 'resolved_records.id', 'patient_evaluations.id')
                  .innerJoin('patient_records_still_valid as resolved_still_valid', 'resolved_still_valid.id', 'patient_evaluations.id')
                  .where('patient_evaluations.evaluates_record_id', '=', eb.ref('patient_records_aggregated.id'))
                  .where('resolved_records.specific_snomed_concept_id', 'in', [
                    RESOLVED.id,
                    OBSOLETE.id,
                  ])
                  .select('patient_evaluations.id'),
              ),
            )
          ]),
        ])
      )
      .select([
        'due_to_id',
        's_expression',
        'patient_record_id',
      ])
  },
  formatResult: identity,
})
