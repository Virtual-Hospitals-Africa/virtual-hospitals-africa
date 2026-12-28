import type { Expression } from 'kysely'
import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import { EVENT, RESOLVED } from '../../shared/snomed_concepts.ts'

/*
  The still-valid resolutions of `record_id`. A resolved record still counts for its history, but is
  no longer active. Every reader of "active" asks this, so the two kinds of resolution never drift
  apart:

    - Resolved as recorded: the record carries its own Resolved event. The episode had already
      ended when it was reported ("cough since the 1st, gone since the 8th", as the finding modal
      records it), so the end date is part of what the record says.
    - Resolved later: a RESOLVED evaluation of the record. A later answer says the earlier record no
      longer holds (patient_findings.recordResolved, or a resolving No). A diagnosis, being itself an
      evaluation, is only ever resolved this way. The marker has no date of its own today, only its
      created_at; a patient_events row on the marker record is where one would go.

  OBSOLETE is not a resolution: a No since contradicted was never true, so it counts for no history.
*/
export function resolutionsOf(trx: TrxOrDbOrQueryCreator, record_id: Expression<string>) {
  const resolved_as_recorded = trx.selectFrom('patient_record_qualifiers')
    .innerJoin('patient_records as resolved_event', 'resolved_event.id', 'patient_record_qualifiers.id')
    .innerJoin('patient_records_still_valid as resolved_event_still_valid', 'resolved_event_still_valid.id', 'patient_record_qualifiers.id')
    .where('patient_record_qualifiers.qualifies_record_id', '=', record_id)
    .where('resolved_event.root_snomed_concept_id', '=', EVENT.id)
    .where('resolved_event.specific_snomed_concept_id', '=', RESOLVED.id)
    .select('patient_record_qualifiers.id')

  const resolved_later = trx.selectFrom('patient_evaluations')
    .innerJoin('patient_records as resolved_marker', 'resolved_marker.id', 'patient_evaluations.id')
    .innerJoin('patient_records_still_valid as resolved_marker_still_valid', 'resolved_marker_still_valid.id', 'patient_evaluations.id')
    .where('patient_evaluations.evaluates_record_id', '=', record_id)
    .where('resolved_marker.specific_snomed_concept_id', '=', RESOLVED.id)
    .select('patient_evaluations.id')

  return resolved_as_recorded.unionAll(resolved_later)
}
