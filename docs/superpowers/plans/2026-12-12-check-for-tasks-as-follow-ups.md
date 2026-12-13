# check_for tasks as follow ups, and measure tasks on the vitals page: plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** proposed, waiting on Will's review. Nothing here is built.

**Goal:** Show the additional tasks page's check_for tasks in the same "Due to …" follow-up groups the warning signs
page uses, answered the same way (checking a finding opens the FindingModal; "None of the above" posts the rest as
No). Show the patient's measure tasks on the measure_vitals page, which waits for the rules to settle before it
renders.

**Architecture:** The follow-up groups and their "None of the above" become one component that takes its groups as
props, so it doesn't care where they came from. Warning signs still builds its groups from the rules dry run. The
additional tasks page builds them from its stored check_for tasks. Answers go through the routes that exist already:
`clinical_finding` for a Yes, `none_of_the_above_findings` for the rest. The second route already rules out a possible
diagnosis, but only for a task marked `rules_out_diagnosis` (done 2026-12-12).

**Tech stack:** Fresh 2 islands with Preact signals, Kysely, Deno tests (model and web).

**Decided already (2026-12-12):** only "None of the above" downgrades to improbable, and only for a task marked
`rules_out_diagnosis`. Measure tasks belong on the vitals page, which waits for the rules to settle before rendering.

## Global constraints

- Web tests check what the server renders and records, not island props (memory: web tests assert DOM).
- Don't change the warning signs page's behaviour. Its web tests (`warning_signs`, `still_present`) must still pass
  unchanged.
- check_for answers use the routes that exist now. No new POST route.

## Open questions for Will (answer before Task 1)

1. **Measure tasks that vitals itself triggers.** "Measure blood glucose in decreased consciousness" is due to the
   consciousness answer recorded *on* the vitals page, so the task doesn't exist until vitals is submitted. My pick:
   after submitting vitals, return to the vitals page whenever that submission created new measure tasks, with the
   same "Follow up based on new findings" banner the additional tasks page shows, and only move on once none are open.
   The other option is to leave such tasks on the additional tasks page.
2. **Once measure tasks move, does the additional tasks page show any measurements at all?** My pick: no. It shows
   check_for groups and reference docs. A measure task created after vitals (by an additional-tasks answer, say)
   sends the nurse back to vitals with the same banner.

## File structure

- `islands/FollowUps/FollowUpGroups.tsx` (new): extracted from `islands/WarningSigns/FollowUpsPanel.tsx`. It renders
  the groups (to check, checked, previously absent) and the "None of the above" button. It doesn't know about portals
  or side panels.
- `islands/WarningSigns/FollowUpsPanel.tsx`: becomes the side-panel shell around `FollowUpGroups`.
- `islands/triage/CheckForTasks.tsx` (new): the additional tasks page's island. It holds the groups, opens the
  FindingModal on a check, and posts "None of the above".
- `db/models/additional_tasks.ts`: `followUpGroups(trx, { health_worker_id, encounter })` returns `FollowUpGroup[]`
  from the open check_for tasks, with `existing_record` filled in the same way the dry run does it.
- `components/triage/AdditionalTasks.tsx`: renders `CheckForTasks` in place of `CheckForGroup`, and drops
  `MeasurementGroup`.
- `routes/.../triage/measure_vitals.tsx` and `components/vitals/*`: render open measure tasks under "Additional
  measurements". The POST records them with the vitals.
- `routes/.../open_encounter/_middleware.tsx`: add `measure_vitals` to `REQUIRE_EVENTS_ALL_PROCESSED_FOR_PATHS`.

## Tasks

### Task 1: Extract `FollowUpGroups`

**Interfaces:**
- Produces: `FollowUpGroups({ groups: FollowUpGroup[], checked_signs, onCheck, onOpenDetails, onNoneOfTheAbove, none_of_the_above_saving })`
- `FollowUpGroup` stays in `islands/WarningSigns/follow_ups.ts`. If both islands import it, move it to
  `islands/FollowUps/follow_ups.ts`.

- [ ] Move the group rendering and the "None of the above" button out of `FollowUpsPanel` into `FollowUpGroups`.
      `FollowUpsPanel` keeps the portal, the dismiss button and the spinner.
- [ ] Run `test/web/patients/open_encounter/triage/warning_signs.test.ts`, `still_present.test.ts` and
      `none_of_the_above_findings.test.ts`. Expected: the same results as before the move.

### Task 2: `additional_tasks.followUpGroups`

**Interfaces:**
- Produces: `additional_tasks.followUpGroups(trx, { health_worker_id, encounter }): Promise<FollowUpGroup[]>`. There is
  one group per task, `due_to` is the task's due_to rendered as an `EnteredFinding`, and `key` is the task's
  evaluation id.

- [ ] Model test `test/models/additional_tasks_follow_up_groups.test.ts`:
  - a patient with a possible anaphylaxis has one group, due to "Anaphylaxis Diagnosis: Possible diagnosis", listing
    the task's findings;
  - a finding already recorded No this encounter has `existing_record.existence === 'No'`;
  - a task already answered (DONE) gives no group.
- [ ] Run it and watch it fail, implement it from `getTasksGroups`, then run it again and watch it pass.

### Task 3: `CheckForTasks` on the additional tasks page

**Interfaces:**
- Consumes: `FollowUpGroups` from Task 1 and `additional_tasks.followUpGroups` from Task 2.
- Answers go to `POST .../open_encounter/clinical_finding` (Yes, from the FindingModal) and
  `POST .../open_encounter/none_of_the_above_findings` with `{ task_description, findings }`. Both exist already.

- [ ] Web tests in `additional_tasks_and_investigations.test.ts`:
  - the page renders a `data-due-to="anaphylaxis-diagnosis-possible-diagnosis"` group listing the anaphylaxis
    findings;
  - posting "None of the above" for that task records each finding as No and makes anaphylaxis improbable;
  - doing the same for "Check for urgent signs in suspected malaria" records the Nos but leaves malaria possible.
- [ ] Rewrite the anaphylaxis test that reads `check_for` from the form values (insect bite with low BP) to check the
      rendered group instead.
- [ ] Implement `CheckForTasks`. Remove `CheckForGroup` and its form fields, since check_for is no longer posted with
      the page.
- [ ] Submitting the page still requires each group to be answered, using the same "unanswered" rule that warning
      signs uses (InnerContent's `unanswered`).

### Task 4: Measure tasks on the vitals page

**Interfaces:**
- Consumes: `additional_tasks.getTasksGroups`, filtered to `measure` tasks.

- [ ] Web test in `measure_vitals.test.ts`: a patient answered "Reacts to voice" whose vitals are submitted returns to
      the vitals page, which shows "Follow up based on new findings" and a blood glucose input. Submitting 5.1 then
      moves on to additional tasks. This follows Open question 1, answered as my pick.
- [ ] Move the blood glucose assertions out of `additional_tasks_and_investigations.test.ts` into that test.
- [ ] Add `measure_vitals` to `REQUIRE_EVENTS_ALL_PROCESSED_FOR_PATHS`.
- [ ] Render open measure tasks on the vitals page and post them with the vitals. Mark the tasks DONE the same way
      `additional_tasks.procedureCompletedTasks` does.
- [ ] Drop `MeasurementGroup` from the additional tasks page.

### Task 5: Full check

- [ ] `deno task check`.
- [ ] The open-encounter web suite plus `test/models`: no new failures against the 2026-12-12 baseline.

## Review focus

1. A task answered on warning signs (via its follow ups) and still open here. It should show as answered, not ask
   again.
2. A Yes recorded through the FindingModal that raises a new check_for task on this page. The page must add the new
   group rather than drop the nurse's place.
3. "None of the above" on a task whose findings are partly answered Yes. Only the unanswered ones become No.
4. Measure tasks for children: blood glucose units and age filtering on the vitals page.
5. The wait on vitals timing out (10s) while the event processor is down. The page should still render, as the other
   waiting pages do today.
