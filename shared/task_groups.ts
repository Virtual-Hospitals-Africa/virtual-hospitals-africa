import type { EnteredFinding, FindingToCheckFor } from '../types.ts'

/*
  Shared by the task_groups route and the islands that call it. Kept free of the task
  definitions so that importing it doesn't bundle them into an island.
*/

// Only check_for tasks are served for now, as the follow up groups both triage pages render
export type TaskGroupType = 'check_for'

// open: some finding still unanswered. closed: every finding answered.
export type FollowUpGroupStatus = 'all' | 'open' | 'closed'

export type TaskGroupsSearch = {
  type: TaskGroupType
  status?: FollowUpGroupStatus
  // Task ids (descriptions) the caller already shows
  omit?: string[]
}

export type TaskGroupsResponse = {
  groups: { key: string; due_to: EnteredFinding; findings_to_check_for: FindingToCheckFor[] }[]
}

// ?type=check_for&status=open&omit=Task%20one&omit=Task%20two
export function taskGroupsUrl(route: string, { type, status, omit = [] }: TaskGroupsSearch): string {
  const params = new URLSearchParams({ type })
  if (status) params.set('status', status)
  for (const task_id of omit) params.append('omit', task_id)
  return `${route}?${params}`
}
