import { afterAll, beforeAll } from 'std/testing/bdd.ts'
import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import db from '../../../../../db/db.ts'
import { events } from '../../../../../db/models/events.ts'
import { ASTHMA } from '../../../../../shared/snomed_concepts.ts'
import { describeParallel, itParallel } from '../../../../_helpers/testParallel.ts'
import waitUntilTestServerUp from '../../../../_helpers/waitUntilTestServerUp.ts'
import { setupConsultation } from './_setup.ts'

const COUGH = '(finding (snomed_concept "Clinical finding" "finding") (snomed_concept "Cough" "finding"))'
const CETIRIZINE = '(taking_medication (medication (snomed_concept "Product containing only cetirizine" "medicinal product")))'

describeParallel('/app/organizations/[organization_id]/patients/[patient_id]/open_encounter/consultation/clinical_notes', () => {
  beforeAll(waitUntilTestServerUp)
  beforeAll(() => events.initializeAllProcessedPubSub())
  afterAll(() => events.closeAllProcessedPubSub({ graceful: false }))
  afterAll(() => db.destroy())

  itParallel('summarizes what was found, diagnosed, prescribed and ordered, none of it to be entered', async () => {
    const { get, post, postClinicalFinding } = await setupConsultation({ taking_medications: [CETIRIZINE] })
    const cough_id = await postClinicalFinding({ s_expression: COUGH, priority_level: null })
    await post('diagnoses/save', { snomed_concept_id: ASTHMA.id, certainty: 'possible', evidence_record_ids: [cough_id] })
    await post('diagnoses/save', { snomed_concept_id: ASTHMA.id, certainty: 'probable', evidence_record_ids: [cough_id] })

    const $ = await get('clinical_notes')
    const findings = $('#summary-findings').text()
    assert(findings.includes('Cough'), findings)
    assert(findings.includes('Temperature37.6°C'), findings)
    const diagnoses = $('#summary-diagnoses').text()
    assert(diagnoses.includes('AsthmaProbable (was possible) · Cough'), diagnoses)
    const prescriptions = $('#summary-prescriptions').text()
    assert(prescriptions.includes('Amoxicillin 500 mg capsule'), prescriptions)
    assert(prescriptions.includes('Cetirizine'), prescriptions)
    assert($('#summary-orders').text().includes('Chest X-rayDiagnostic test · Non-urgent'))
    assertEquals($('form#consultation').find('input:not([type=hidden]), textarea, select').length, 0)
  })

  itParallel('leaves out the diagnoses when there are none', async () => {
    const { get } = await setupConsultation()
    const $ = await get('clinical_notes')
    assertEquals($('#summary-diagnoses').length, 0)
    assertEquals($('#summary-orders').length, 1)
  })
})
