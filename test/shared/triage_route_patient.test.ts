import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { triageNextStepRecommendations } from '../../shared/triage_route_patient.ts'
import { RenderedEmployeeWithPresenceAndSeniority } from '../../types.ts'

// Only the fields triageNextStepRecommendations reads. clinic_employees comes sorted most senior first.
const shcp = { employee_id: 'shcp', at_work: true } as unknown as RenderedEmployeeWithPresenceAndSeniority
const nurse = { employee_id: 'nurse', at_work: true } as unknown as RenderedEmployeeWithPresenceAndSeniority

describe('triageNextStepRecommendations', () => {
  it('suggests checking with a colleague and notifies the SHCP for an Urgent patient with nothing the health worker cannot do', () => {
    const { next_step, to_be_notified } = triageNextStepRecommendations('Urgent', [shcp, nurse], [])
    assertEquals(next_step, 'check_with_colleague')
    assertEquals(to_be_notified, [shcp])
  })

  it('notifies nobody when the clinic has no employees to check with', () => {
    const { next_step, to_be_notified } = triageNextStepRecommendations('Urgent', [], [])
    assertEquals(next_step, 'check_with_colleague')
    assertEquals(to_be_notified, [])
  })

  it('awaits consultation and notifies nobody for a Non-urgent patient', () => {
    const { next_step, to_be_notified } = triageNextStepRecommendations('Non-urgent', [shcp, nurse], [])
    assertEquals(next_step, 'await_consultation')
    assertEquals(to_be_notified, [])
  })
})
