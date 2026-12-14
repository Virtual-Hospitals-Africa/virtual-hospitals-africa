import { completeAndProceedToNextStep, completedProcedure } from '../_middleware.tsx'
import type { TriageContext } from '../../../../../../../../types.ts'
import { postHandler } from '../../../../../../../../backend/postHandler.ts'
import WarningSignsPage from '../../../../../../../../islands/WarningSigns/Page.tsx'
import { InsertedRecord, NegativeFindingToInsert, patient_findings } from '../../../../../../../../db/models/patient_findings.ts'
import { filter } from '../../../../../../../../util/inParallel.ts'
import { WARNING_SIGNS } from '../../../../../../../../shared/warning_signs.ts'
import { satisfyingSExpression } from '../../../../../../../../db/models/s_expression.ts'
import { promiseProps } from '../../../../../../../../util/promiseProps.ts'

import { assert } from 'std/assert/assert.ts'

import {
  AgeDetermination,
  CommonSymptom,
  FindingSiteWithMaybeRecords,
  TrxOrDb,
  WarningSign,
  WarningSignWithMaybeRecord,
} from '../../../../../../../../types.ts'
import { normalForm } from '../../../../../../../../shared/s_expression.ts'
import { asNormalFormSExpression } from '../../../../../../../../shared/patient_records.ts'
import partition from '../../../../../../../../util/partition.ts'
import { SearchResult } from '../../../../../../../../db/models/_base.ts'
import { ORDERED_PRIORITIES } from '../../../../../../../../shared/priorities.ts'
import { events } from '../../../../../../../../db/models/events.ts'
import { NO_QUALIFIER } from '../../../../../../../../shared/snomed_concepts.ts'

import { assertOr400, assertOr409 } from '../../../../../../../../util/assertOr.ts'
import { now } from '../../../../../../../../db/helpers.ts'
import { exists } from '../../../../../../../../util/exists.ts'
import { COMMON_SYMPTOMS } from '../../../../../../../../shared/common_symptoms.ts'
import { FINDING_SITES } from '../../../../../../../../shared/finding_site_signs.ts'

import sortBy from '../../../../../../../../util/sortBy.ts'
import type { InsertableFindingBase, MatchingFinding } from '../../../../../../../../shared/s_expression_schemas.ts'
import { brief_history } from '../../../../../../../../db/models/brief_history.ts'
import { COMMON_CONDITIONS } from '../../../../../../../../shared/brief_history.ts'
import { subsets } from '../../../../../../../../util/subsets.ts'
import { patient_findings_with_modifiers } from '../../../../../../../../db/models/patient_findings_with_modifiers.ts'
import { TriagePage } from './_middleware.tsx'
import { existingFindingsMatching } from '../../../../../../../../db/models/additional_tasks.ts'
import { inverseSExpression } from '../../../../../../../../shared/s_expression_inverse.ts'
import { TriageWarningSignsSchema } from '../../../../../../../../shared/warning_signs_post.ts'
import { still_present_findings, type StillPresentFindingRecord } from '../../../../../../../../db/models/still_present_findings.ts'
import type { StillPresentFinding } from '../../../../../../../../islands/WarningSigns/StillPresentPanel.tsx'

const NoInsertOnAccountOfEveryUncheckedSignAlreadyRecorded = Symbol(
  'NoInsertOnAccountOfEveryUncheckedSignAlreadyRecorded',
)

type InsertedSummary = {
  procedure_id: string
  records: InsertedRecord[]
} | typeof NoInsertOnAccountOfEveryUncheckedSignAlreadyRecorded

/*
  Positive findings were saved one at a time through the clinical_finding route as they
  were checked, and removed through its mark_as_error route. So on submission the page
  vouches for the records it still shows (saved_record_ids), which must all be valid
  positive findings of this encounter and must account for every positive finding recorded
  under this step, and lists the signs left unchecked (none_of_these), each recorded as
  absent unless this encounter already has a record for it, of any existence.
*/
export const handler = postHandler(
  TriageWarningSignsSchema,
  async (ctx: TriageContext, { saved_record_ids, none_of_these }) => {
    const {
      trx,
      patient_id,
      employment_id,
      patient_encounter_id,
      patient_age_determination,
      patient_encounter_employee_id,
      workflow_step_snomed_concept,
    } = ctx.state

    assert(workflow_step_snomed_concept)

    const completed_procedure = await completedProcedure(ctx)

    for (const s_expression of none_of_these.s_expressions) {
      assertOr400(s_expression.existence === 'Yes', 'Send the unchecked signs as positive findings, they are recorded as absent here')
    }

    const valid_positive_findings = await patient_findings.findAll(trx, {
      patient_id,
      patient_encounter_id,
      not_measurements: true,
    })
    assertSavedRecordsAreThePositiveFindings()
    await assertEveryStillPresentFindingAnswered()
    const inserted = await insertUncheckedSignsAsAbsent()
    const response = await completeAndProceedToNextStep(ctx)
    await dispatchEvent(inserted)

    return response

    /*
      Each finding the "Since the last visit" panel asks about must be answered: No through the
      resolved route, which resolves it in this encounter, or Yes, recording the finding afresh.
      A Yes is any valid positive finding of the same concept in this encounter, as the modal may
      add qualifiers or an onset to it.
    */
    async function assertEveryStillPresentFindingAnswered() {
      const concepts_recorded_yes = new Set(valid_positive_findings.map((finding) => finding.specific_snomed_concept_id))
      const unanswered = (await still_present_findings.forEncounter(trx, { patient_id, patient_encounter_id }))
        .filter(({ finding, resolved_in_this_encounter }) => !resolved_in_this_encounter && !concepts_recorded_yes.has(finding.specific_snomed_concept_id))
      assertOr400(
        !unanswered.length,
        `Ask whether each finding from an earlier visit is still present. Unanswered: ${
          unanswered.map(({ finding }) => finding.specific_snomed_concept_name).join(', ')
        }`,
      )
    }

    function assertSavedRecordsAreThePositiveFindings() {
      const valid_positive_ids = new Set(valid_positive_findings.map((finding) => finding.id))
      const claimed_ids = new Set(saved_record_ids)

      const not_valid = saved_record_ids.filter((id) => !valid_positive_ids.has(id))
      assertOr409(
        !not_valid.length,
        `These saved_record_ids are not valid positive findings of this encounter: ${not_valid.join(', ')}`,
      )

      const not_resubmitted = valid_positive_findings
        .filter((finding) => completed_procedure && finding.as_part_of_procedure?.id === completed_procedure.procedure_id)
        .filter((finding) => !claimed_ids.has(finding.id))
        .map((finding) => finding.id)
      assertOr409(
        !not_resubmitted.length,
        `It is expected that the frontend resubmit the records of positive findings saved from this page. Missing: ${not_resubmitted.join(', ')}`,
      )
    }

    async function insertUncheckedSignsAsAbsent(): Promise<InsertedSummary> {
      const nodes = new Map<string, InsertableFindingBase>()
      for (const node of none_of_these.s_expressions) {
        nodes.set(inverseSExpression(node), node)
      }

      const matching = new Map<string, MatchingFinding>(
        nodes.entries().map(([s_expression, node]) => [s_expression, { ...node, existence: 'Any' }]),
      )
      const existing_findings = await existingFindingsMatching(trx, { patient_id, patient_encounter_id, nodes: matching })
      const already_recorded = new Set(existing_findings.map((finding) => finding.s_expression))

      const findings_to_insert = [...nodes.entries()]
        .filter(([s_expression]) => !already_recorded.has(s_expression))
        .map(([, node]): NegativeFindingToInsert => ({
          ...node,
          existence: 'No',
          value_snomed_concept: { atom: 'snomed_concept', ...NO_QUALIFIER },
        }))

      if (!findings_to_insert.length) return NoInsertOnAccountOfEveryUncheckedSignAlreadyRecorded
      assertOr400(patient_age_determination, 'Need patient age to record findings')

      return await patient_findings.insertManyNegative(
        trx,
        {
          patient_id,
          employment_id,
          patient_encounter_id,
          patient_encounter_employee_id,
          patient_age_determination,
          findings: findings_to_insert,
          procedure: completed_procedure || {
            create_with_specific_snomed_concept_id: exists(workflow_step_snomed_concept?.id),
          },
        },
      )
    }

    function dispatchEvent(
      inserted: InsertedSummary,
    ) {
      if (inserted === NoInsertOnAccountOfEveryUncheckedSignAlreadyRecorded) return
      return events.insert(trx, {
        type: 'FindingsAdded',
        data: {
          patient_id,
          patient_encounter_id,
          patient_age_determination,
          ...inserted,
        },
      })
    }
  },
)

async function getAllFindingsReportedPreviouslyOnThisPage(
  ctx: TriageContext,
) {
  const { trx, patient_id, patient_encounter_id } = ctx.state
  const completed_procedure = await completedProcedure(ctx)
  if (!completed_procedure) return []
  return patient_findings_with_modifiers.findAll(trx, {
    patient_id,
    patient_encounter_id,
    ...completed_procedure,
    // Leave in so we don't overwrite these records
    include_negative: true,
    before: now,
  })
}

export async function getWarningSignsForPatient(
  trx: TrxOrDb,
  patient_id: string,
  patient_age_determination: AgeDetermination | null = null,
): Promise<WarningSign[]> {
  const signs = WARNING_SIGNS[patient_age_determination || 'adult']
  const [having_prompt_when, no_prompt_when] = partition(
    signs,
    (sign) => !!sign.prompt_when_s_expression || !!sign.prompt_when_not_s_expression,
  )
  const satisfying_prompt_when = await filter(having_prompt_when, promptWhen)
  const warning_signs_for_patient = [...no_prompt_when, ...satisfying_prompt_when]
  return sortBy(
    warning_signs_for_patient,
    (sign) => ORDERED_PRIORITIES.indexOf(sign.priority),
    (sign) => signs.indexOf(sign),
  )

  async function promptWhen({ prompt_when_s_expression, prompt_when_not_s_expression }: WarningSign) {
    assert(Number(!!prompt_when_s_expression) + Number(!!prompt_when_not_s_expression) === 1)
    const { satisfies } = await satisfyingSExpression(trx, {
      patient_id,
      s_expression: prompt_when_s_expression || prompt_when_not_s_expression!,
    })
    return prompt_when_s_expression ? satisfies : !satisfies
  }
}

type PriorFinding = SearchResult<typeof patient_findings_with_modifiers>

/*
  Prior findings by every normal form they could be matched under. We don't use the value when
  calculating the normal form here so that negative findings match. That is if a previous
  submission found no chest pain, then that should match and be the finding corresponding to
  the chest pain warning sign.

  Findings may add qualifiers or attributes. So we look for any subset of them when looking for matches
  With a modest size of these, this should not get out of hand.
  Several findings can produce the same key (Burn, and Moderate Burn without its qualifier), so a
  finding as recorded in full claims a key ahead of any finding's subset, and positive ahead of
  negative. Otherwise the negative Moderate Burn could stand in for the sign matching the positive Burn.
*/
function priorFindingsByNormalForm(prior_findings: PriorFinding[]): Map<string, PriorFinding> {
  const prior_findings_map = new Map<string, PriorFinding>()

  function normalFormOf(prior_finding: PriorFinding, modifiers: PriorFinding['modifiers'], attributes: PriorFinding['attributes']) {
    return asNormalFormSExpression({ ...prior_finding, modifiers, attributes, existence: 'Yes', value: null })
  }

  const prior_findings_positive_first = sortBy(prior_findings, (finding) => finding.existence === 'Yes' ? 0 : 1)
  for (const prior_finding of prior_findings_positive_first) {
    const in_full = normalFormOf(prior_finding, prior_finding.modifiers, prior_finding.attributes)
    if (!prior_findings_map.has(in_full)) prior_findings_map.set(in_full, prior_finding)
  }
  for (const prior_finding of prior_findings_positive_first) {
    for (const modifier_subset of subsets(prior_finding.modifiers)) {
      for (const attribute_subset of subsets(prior_finding.attributes)) {
        const as_subset = normalFormOf(prior_finding, modifier_subset, attribute_subset)
        if (!prior_findings_map.has(as_subset)) prior_findings_map.set(as_subset, prior_finding)
      }
    }
  }
  return prior_findings_map
}

/*
  The sign with the prior finding that stands for it, if any. Normalize the sign's s_expression
  (WARNING_SIGNS use 'clinical_finding' atom, map keys use 'finding' atom from asNormalFormSExpression)
*/
function signWithPriorRecord(
  sign: WarningSign | CommonSymptom | WarningSignWithMaybeRecord,
  prior_findings_map: Map<string, PriorFinding>,
): { sign: WarningSignWithMaybeRecord; matching_prior_finding: PriorFinding | undefined } {
  const normalized_sign_s_expression = normalForm(sign.clinical_finding_s_expression)
  const matching_prior_finding = prior_findings_map.get(normalized_sign_s_expression)
  if (!matching_prior_finding) return { sign: { ...sign, existing_record: undefined }, matching_prior_finding }

  const existing_record: WarningSignWithMaybeRecord['existing_record'] = {
    id: matching_prior_finding.id,
    existence: matching_prior_finding.existence,
  }
  if (matching_prior_finding.existence === 'Yes') {
    const canonical_normal_form = asNormalFormSExpression({
      ...matching_prior_finding,
      value: null,
    })
    if (canonical_normal_form !== normalized_sign_s_expression) {
      existing_record.augmented = {
        s_expression: canonical_normal_form,
        display: matching_prior_finding.displays.full,
        priority: matching_prior_finding.priority,
      }
    }
  }
  return { sign: { ...sign, existing_record }, matching_prior_finding }
}

/*
  The finding sites the page can be filtered by, each sign carrying the prior record standing for it.
  Unlike the warning signs, these do not claim a record: the same headache recorded earlier also shows
  under Common Symptoms. Only adults are covered, as the pages are from the adult guide.
*/
export function findingSitesWithPriorRecords(
  prior_findings: PriorFinding[],
  patient_age_determination: AgeDetermination | null,
): FindingSiteWithMaybeRecords[] {
  if ((patient_age_determination || 'adult') !== 'adult') return []
  const prior_findings_map = priorFindingsByNormalForm(prior_findings)
  return FINDING_SITES.map((site) => ({
    ...site,
    signs: site.signs.map((sign) => signWithPriorRecord(sign, prior_findings_map).sign),
  }))
}

function* signsMatchedWithPriorRecords(
  prior_findings: PriorFinding[],
  warning_signs_for_patient: WarningSign[],
  common_symptoms: CommonSymptom[],
): Generator<WarningSignWithMaybeRecord> {
  const prior_findings_remaining = new Set(prior_findings)
  const prior_findings_map = priorFindingsByNormalForm(prior_findings)

  const warning_signs_and_common_symptoms: Array<WarningSign | CommonSymptom> = [
    ...warning_signs_for_patient,
    ...common_symptoms,
  ]

  // Loop over the signs looking for findings that have identical
  // s_expressions, removing them as we go. Any that are left
  // over we send as well (these were the result of search)
  for (const sign of warning_signs_and_common_symptoms) {
    const { sign: with_record, matching_prior_finding } = signWithPriorRecord(sign, prior_findings_map)
    if (matching_prior_finding) prior_findings_remaining.delete(matching_prior_finding)
    yield with_record
  }

  for (const finding of prior_findings_remaining) {
    yield priorRecordSign(finding, { id: finding.id, existence: finding.existence })
  }
}

// A recorded finding no predefined sign stands for, as a sign
function priorRecordSign(finding: PriorFinding, existing_record: WarningSignWithMaybeRecord['existing_record']): WarningSignWithMaybeRecord {
  return {
    priority: finding.priority,
    // As with every sign, the s_expression is of the finding itself; whether it was present is existing_record's to say
    clinical_finding_s_expression: asNormalFormSExpression({ ...finding, existence: 'Yes', value: null }),
    name: finding.specific_snomed_concept_name,
    description: finding.specific_snomed_concept_category,
    existing_record,
    predefined_attributes: finding.predefined_attributes,
    relevant_qualifiers: finding.relevant_qualifiers,
    onset_required: finding.onset_required,
    category: 'Prior record' as const,
  }
}

const LAST_RECORDED_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Johannesburg' })

/*
  The rows of the "Since the last visit" panel. Each asks about the earlier finding as the sign
  that stands for it on this page when there is one, so answering Yes checks that sign in the
  table too, else as a Prior record sign. The sign carries no existing_record: a Yes records the
  finding afresh in this encounter.
*/
function stillPresentRows(
  records: StillPresentFindingRecord[],
  signs: Array<WarningSign | CommonSymptom>,
): StillPresentFinding[] {
  const signs_by_normal_form = new Map(signs.map((sign) => [normalForm(sign.clinical_finding_s_expression), sign]))
  return records.map(({ finding, resolved_in_this_encounter }) => {
    const normal_form = asNormalFormSExpression({ ...finding, existence: 'Yes', value: null })
    const sign = signs_by_normal_form.get(normal_form)
    return {
      record_id: finding.id,
      last_recorded: LAST_RECORDED_FORMAT.format(new Date(finding.created_at)),
      sign: sign ? { ...sign, existing_record: undefined } : priorRecordSign(finding, undefined),
      resolved_in_this_encounter,
    }
  })
}

function getBriefHistory(
  { state: { trx, patient_id, encounter, health_worker_id } }: TriageContext,
) {
  return brief_history.renderedMostRecentRecords(
    trx,
    {
      patient_id,
      encounter,
      health_worker_id,
      conditions: COMMON_CONDITIONS.filter((condition) => condition.key === 'pregnancy'),
    },
  )
}

export async function TriageWarningSignsPage(
  ctx: TriageContext,
) {
  const {
    prior_findings,
    warning_signs_for_patient,
    brief_history,
    still_present_records,
  } = await promiseProps({
    prior_findings: getAllFindingsReportedPreviouslyOnThisPage(ctx),
    warning_signs_for_patient: getWarningSignsForPatient(ctx.state.trx, ctx.state.patient_id, ctx.state.patient_age_determination),
    brief_history: getBriefHistory(ctx),
    still_present_records: still_present_findings.forEncounter(ctx.state.trx, {
      patient_id: ctx.state.patient_id,
      patient_encounter_id: ctx.state.patient_encounter_id,
    }),
  })

  const warning_signs = signsMatchedWithPriorRecords(
    prior_findings,
    warning_signs_for_patient,
    COMMON_SYMPTOMS,
  )
  const finding_sites = findingSitesWithPriorRecords(prior_findings, ctx.state.patient_age_determination)

  const warning_signs_search_params = new URLSearchParams()
  warning_signs_search_params.set('age_determination', exists(ctx.state.patient_age_determination))
  if (brief_history.pregnancy?.existence === 'Yes') {
    warning_signs_search_params.set('pregnancy', 'true')
  }

  return (
    <WarningSignsPage
      search_route={`/app/snomed/warning-signs?${warning_signs_search_params}`}
      post_route={`${ctx.state.open_encounter_pathname}/clinical_finding`}
      rules_dry_run_route={`${ctx.state.open_encounter_pathname}/rules_dry_run`}
      none_of_the_above_findings_route={`${ctx.state.open_encounter_pathname}/none_of_the_above_findings`}
      follow_up_routes={{
        await_rules_processed: `${ctx.state.open_encounter_pathname}/await_rules_processed`,
        task_groups: `${ctx.state.open_encounter_pathname}/task_groups`,
      }}
      warning_signs={Array.from(warning_signs)}
      finding_sites={finding_sites}
      still_present_findings={stillPresentRows(still_present_records, [...warning_signs_for_patient, ...COMMON_SYMPTOMS])}
      findings_route={`${ctx.state.open_encounter_pathname}/findings`}
    />
  )
}

export default TriagePage(TriageWarningSignsPage)
