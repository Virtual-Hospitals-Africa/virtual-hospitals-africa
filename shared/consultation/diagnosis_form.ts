import { z } from 'zod'
import type { DiagnosisCertainty } from '../../db.d.ts'
import { DIAGNOSIS } from '../snomed_concepts.ts'
import { RecordValueLink, RenderedDiagnosisWithHistory, RenderedPatientHistory, RenderedSidebarWorkflow } from '../../types.ts'
import { uniqBy } from '../../util/uniqBy.ts'

// Most certain first, as they are offered
export const CERTAINTIES = ['definite', 'probable', 'equivocal', 'possible', 'improbable'] as const satisfies DiagnosisCertainty[]

export const DiagnosisSchema = z.object({
  snomed_concept_id: z.coerce.string(),
  certainty: z.enum(CERTAINTIES),
  evidence_record_ids: z.string().uuid().array().optional().default([]),
})

export type DiagnosisPostBody = z.input<typeof DiagnosisSchema>

// Those the health worker made themself, the only ones they can remove. They differ with another's by making their own.
export function ownDiagnoses({ history }: RenderedDiagnosisWithHistory) {
  return history.filter(({ provider }) => provider?.is_me)
}

export type EvidenceOption = {
  id: string
  name: string
  detail: string | null
}

export type EvidenceOptions = {
  this_visit: EvidenceOption[]
  history: EvidenceOption[]
}

type Evidence = { id: string; displays: { finding: string; value: string | RecordValueLink | null } }

function asOption({ id, displays: { finding, value } }: Evidence): EvidenceOption {
  return { id, name: finding, detail: typeof value === 'string' ? value : value?.title ?? null }
}

/*
  What a diagnosis can be based on: the findings of this visit and what is known of the patient's
  history. Evidence already given that is among neither, as for a rule that cited something else,
  is offered under this visit so that saving does not drop it.
*/
export function evidenceOptions({ this_visit_findings, patient_history, diagnoses }: {
  this_visit_findings: RenderedSidebarWorkflow[]
  patient_history: RenderedPatientHistory
  diagnoses: RenderedDiagnosisWithHistory[]
}): EvidenceOptions {
  const { pre_existing_conditions, allergies, family_history, major_surgeries, lifestyle } = patient_history
  const history = [...pre_existing_conditions, ...allergies, ...family_history, ...major_surgeries, ...lifestyle]
    // A chronic condition is part of the history once diagnosed, but a diagnosis is no evidence of itself
    .filter((record) => record.root_snomed_concept_id !== DIAGNOSIS.id)
  const history_ids = new Set(history.map(({ id }) => id))

  const found_this_visit = this_visit_findings.toReversed()
    .flatMap(({ steps }) => steps.flatMap(({ records }) => records))
  const already_given = diagnoses.flatMap(({ evidence }) => evidence)

  return {
    this_visit: uniqBy([...found_this_visit, ...already_given].filter(({ id }) => !history_ids.has(id)), 'id').map(asOption),
    history: uniqBy(history, 'id').map(asOption),
  }
}
