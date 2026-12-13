import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import type { SearchResult } from './_base.ts'
import { patient_findings_with_modifiers } from './patient_findings_with_modifiers.ts'
import { SUPERSEDING_MARKERS } from './patient_records_base.ts'
import { RESOLVED } from '../../shared/snomed_concepts.ts'
import { asNormalFormSExpression } from '../../shared/patient_records.ts'
import sortBy from '../../util/sortBy.ts'
import { arrayIsEmpty } from '../../util/arraySize.ts'
import { WORKFLOW_STEP_SNOMED_CONCEPTS } from '../../shared/workflow.ts'

const WARNING_SIGNS_STEP_ID = WORKFLOW_STEP_SNOMED_CONCEPTS.triage!.warning_signs.snomed_concept_id

export type StillPresentFindingRecord = {
  finding: SearchResult<typeof patient_findings_with_modifiers>
  // Resolved by an answer given in this encounter, so the panel shows it answered No
  resolved_in_this_encounter: boolean
}

/*
  What the "Since the last visit" panel of the warning signs page asks about again: the patient's
  symptom-like findings (SNOMED category "finding", not "disorder") recorded Yes at the warning
  signs step of the last visit (the patient's most recent earlier encounter), still valid, and
  neither recorded with the date they resolved nor marked RESOLVED before this encounter. One marked
  RESOLVED by a No recorded in this encounter is listed, flagged, as the panel's own No resolves it.
  A finding recorded more than once at the last visit is listed once, as its latest record.

  Only the last visit (decided 2026-12-12). This assumes the panel is answered at every encounter:
  a symptom still present at the last visit was asked about there and, if it persisted, recorded
  again, so nothing older needs asking about. If the panel ever stops being answered each encounter,
  symptoms recorded before the last visit drop out of it unasked.
*/
export const still_present_findings = {
  async forEncounter(
    trx: TrxOrDbOrQueryCreator,
    { patient_id, patient_encounter_id }: { patient_id: string; patient_encounter_id: string },
  ): Promise<StillPresentFindingRecord[]> {
    const last_visit = trx.selectFrom('patient_encounters')
      .where('patient_encounters.patient_id', '=', patient_id)
      .where('patient_encounters.id', '!=', patient_encounter_id)
      .orderBy('patient_encounters.created_at', 'desc')
      .limit(1)
      .select('patient_encounters.id')
    const earlier = await patient_findings_with_modifiers.findAll(trx, {
      patient_id,
      patient_encounter_id: last_visit,
      not_measurements: true,
    })
    const symptom_like = earlier.filter((finding) =>
      finding.existence === 'Yes' &&
      finding.specific_snomed_concept_category === 'finding' &&
      !finding.attributes.some((attribute) => attribute.specific_snomed_concept_id === RESOLVED.id)
    )
    if (arrayIsEmpty(symptom_like)) return []

    // Only what the patient reported at warning signs, not what was observed or measured elsewhere
    const reported = await trx.selectFrom('patient_findings')
      .innerJoin('patient_records as procedure_records', 'procedure_records.id', 'patient_findings.procedure_id')
      .where('patient_findings.id', 'in', symptom_like.map((finding) => finding.id))
      .where('procedure_records.specific_snomed_concept_id', '=', WARNING_SIGNS_STEP_ID)
      .select('patient_findings.id')
      .execute()
    const reported_ids = new Set(reported.map(({ id }) => id))
    const reported_symptoms = symptom_like.filter((finding) => reported_ids.has(finding.id))
    if (arrayIsEmpty(reported_symptoms)) return []

    const resolutions = await trx.selectFrom('patient_evaluations')
      .innerJoin('patient_records as marker_records', 'marker_records.id', 'patient_evaluations.id')
      .innerJoin('patient_records_still_valid as marker_still_valid', 'marker_still_valid.id', 'patient_evaluations.id')
      .where('patient_evaluations.evaluates_record_id', 'in', reported_symptoms.map((finding) => finding.id))
      .where('marker_records.specific_snomed_concept_id', '=', SUPERSEDING_MARKERS.RESOLVED.id)
      .select(['patient_evaluations.evaluates_record_id', 'marker_records.patient_encounter_id'])
      .execute()
    const resolved_before = new Set(
      resolutions.filter((r) => r.patient_encounter_id !== patient_encounter_id).map((r) => r.evaluates_record_id),
    )
    const resolved_now = new Set(
      resolutions.filter((r) => r.patient_encounter_id === patient_encounter_id).map((r) => r.evaluates_record_id),
    )

    const latest_first = sortBy(reported_symptoms, (finding) => -new Date(finding.created_at).getTime())
    const by_normal_form = new Map<string, StillPresentFindingRecord['finding']>()
    for (const finding of latest_first) {
      const normal_form = asNormalFormSExpression({ ...finding, existence: 'Yes', value: null })
      if (!by_normal_form.has(normal_form)) by_normal_form.set(normal_form, finding)
    }

    return sortBy(
      [...by_normal_form.values()].filter((finding) => !resolved_before.has(finding.id)),
      (finding) => finding.specific_snomed_concept_name,
    ).map((finding) => ({ finding, resolved_in_this_encounter: resolved_now.has(finding.id) }))
  },
}
