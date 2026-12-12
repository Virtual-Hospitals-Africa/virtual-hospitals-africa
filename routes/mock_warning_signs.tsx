import { Context } from 'fresh'
import { OpenEncounterWorkflowLayout } from '../components/OpenEncounterWorkflowLayout.tsx'
import WarningSignsPage from '../islands/WarningSigns/Page.tsx'
import type { StillPresentFinding } from '../islands/WarningSigns/StillPresentPanel.tsx'
import { getMockPatientByKey } from '../mocks/data/patients.ts'
import { COMMON_SYMPTOMS } from '../shared/common_symptoms.ts'
import { FINDING_SITES } from '../shared/finding_site_signs.ts'
import { WARNING_SIGNS } from '../shared/warning_signs.ts'
import { PRIORITY_SNOMED_CODES } from '../shared/priorities.ts'
import { EmergencyCallButton } from '../islands/EmergencyCallButton.tsx'
import { SidebarHealthWorkerMenu } from '../islands/sidebar/HealthWorkerMenu.tsx'
import { assert } from 'std/assert/assert.ts'
import redirect from '../util/redirect.ts'

/*
  A mock of the triage warning signs page in a later encounter, with sample data but the real
  layout, island and components, to see how the "Since the last visit" panel (StillPresentPanel)
  sits beside them. Saves go to stubs under /mock_warning_signs/ that answer success, so every
  button can be clicked; nothing is recorded. The search box still calls the real search route,
  so it only works when logged in.
*/

const MOCK_ROUTE = '/mock_warning_signs'

const NAV_LINKS = [
  { step: 'warning_signs', route: '#warning_signs', title: 'Warning Signs' },
  { step: 'brief_history', route: '#brief_history', title: 'Brief History' },
  { step: 'vitals', route: '#vitals', title: 'Vitals' },
  { step: 'additional_tasks', route: '#additional_tasks', title: 'Additional Tasks' },
  { step: 'assign_priority', route: '#assign_priority', title: 'Assign Priority' },
  { step: 'route_patient', route: '#route_patient', title: 'Route Patient' },
]

function commonSymptom(key: string) {
  const symptom = COMMON_SYMPTOMS.find((symptom) => symptom.key === key)
  assert(symptom, `No common symptom ${key}`)
  return symptom
}

// Symptom-like findings recorded Yes at the last visit and not resolved since
const STILL_PRESENT_FINDINGS: StillPresentFinding[] = [
  { record_id: 'mock-record-cough', last_recorded: '14 Oct 2026, last visit', sign: commonSymptom('Cough') },
  { record_id: 'mock-record-fever', last_recorded: '14 Oct 2026, last visit', sign: commonSymptom('Fever') },
  { record_id: 'mock-record-fatigue', last_recorded: '2 Sep 2026', sign: commonSymptom('Fatigue') },
]

export const handler = {
  // Stands in for submitting the page
  POST() {
    return redirect(`${MOCK_ROUTE}?submitted=1`)
  },
}

export default function MockWarningSignsPage(ctx: Context<unknown>) {
  const mock_patient = getMockPatientByKey('tuberculosis_45m')
  assert(mock_patient)
  const submitted = ctx.url.searchParams.has('submitted')

  return (
    <OpenEncounterWorkflowLayout
      id='mock-warning-signs'
      url={ctx.url}
      route={ctx.route}
      params={{}}
      nav_links={NAV_LINKS}
      patient={mock_patient.patient}
      priority={{
        name: 'Urgent',
        value_snomed_concept_id: PRIORITY_SNOMED_CODES['Urgent'],
        target_treatment_time: null,
        records: [],
        created_at: new Date(),
        based_on_system_priority_evaluation_description: null,
      }}
      priority_evaluation={null}
      organization_id='example-org-001'
      this_visit_findings={[]}
      this_visit_diagnoses={[]}
      steps_completed={[]}
      patient_history={mock_patient.patient_history}
      ContainerTag='form'
      workflow='triage'
      current_workflow='triage'
      care_team={mock_patient.care_team}
      sidebar_bottom={
        <div className='space-y-3'>
          <EmergencyCallButton href='#emergency' />
          <SidebarHealthWorkerMenu
            display_name='Example Health Worker'
            description='Nurse - Triage'
            avatar_url='/images/avatars/random/female/6.png'
          />
        </div>
      }
      escalation_candidates={[]}
      nearest_hospital={null}
      refer_route='#'
    >
      {submitted && (
        <div className='rounded-md bg-green-50 px-4 py-2 text-sm text-green-800'>
          Submitted (mock): every finding from the last visit was answered.
        </div>
      )}
      <WarningSignsPage
        search_route='/app/snomed/warning-signs?age_determination=adult'
        post_route={`${MOCK_ROUTE}/clinical_finding`}
        rules_dry_run_route={`${MOCK_ROUTE}/rules_dry_run`}
        none_of_the_above_findings_route={`${MOCK_ROUTE}/none_of_the_above_findings`}
        warning_signs={[...WARNING_SIGNS.adult, ...COMMON_SYMPTOMS]}
        finding_sites={FINDING_SITES.map((site) => ({ ...site, signs: [...site.signs] }))}
        still_present_findings={STILL_PRESENT_FINDINGS}
        findings_route={`${MOCK_ROUTE}/findings`}
      />
    </OpenEncounterWorkflowLayout>
  )
}
