import { InsertObject } from 'kysely'
import { DB, MessagePriority } from '../../db.d.ts'
import { BY_TARGET_UUID } from '../../shared/message_targets.ts'
import { RenderedMessageDraft, RenderedMessageTarget, TrxOrDbOrQueryCreator } from '../../types.ts'
import entries from '../../util/entries.ts'
import compact from '../../util/compact.ts'
import { promiseProps } from '../../util/promiseProps.ts'
import { pMap } from '../../util/inParallel.ts'
import { blankSelection, jsonArrayFrom, success_true } from '../helpers.ts'
import { QueryResult } from './_base.ts'
import { threadPriority } from './message_threads.ts'
import { patients } from './patients.ts'
import { message_targets } from './message_targets.ts'
import type { MessageBody } from '../../shared/message_body.ts'

function baseQuery(trx: TrxOrDbOrQueryCreator) {
  return trx
    .selectFrom('message_drafts')
    .select((eb) => [
      'message_drafts.id',
      'message_drafts.employment_id',
      eb.ref('message_drafts.body').$castTo<MessageBody>().as('body'),
      'message_drafts.priority',
      'message_drafts.patient_id',
      'message_drafts.created_at',
      'message_drafts.updated_at',
      jsonArrayFrom(
        eb.selectFrom('message_draft_targets')
          .whereRef(
            'message_draft_targets.message_draft_id',
            '=',
            'message_drafts.id',
          )
          .select([
            'message_draft_targets.id',
            'message_draft_targets.target_type',
            'message_draft_targets.target_uuid',
            'message_draft_targets.target_value',
          ]),
      ).as('targets'),
    ])
}

type IntermediateDraftResult = QueryResult<typeof baseQuery>
type IntermediateTargetResult = IntermediateDraftResult['targets'][number]

function renderTargets(trx: TrxOrDbOrQueryCreator, targets: IntermediateTargetResult[]): Promise<RenderedMessageTarget[]> {
  return pMap(targets, (t) => message_targets.getTarget(trx, t))
}

export const message_drafts = {
  // The viewer's own drafts, last worked on first, with the priority each would be sent at
  async getForEmployees(trx: TrxOrDbOrQueryCreator, { employee_ids }: { employee_ids: string[] }) {
    const drafts = await baseQuery(trx)
      .where('message_drafts.employment_id', 'in', employee_ids)
      .orderBy('message_drafts.updated_at', 'desc')
      .execute()
    const patient_ids = [...new Set(compact(drafts.map(({ patient_id }) => patient_id)))]
    const draft_patients = patient_ids.length ? await patients.getByIds(trx, patient_ids, { include_incomplete_registration: true }) : []

    return pMap(drafts, async (draft) => ({
      ...draft,
      patient: draft_patients.find(({ id }) => id === draft.patient_id) ?? null,
      ...await promiseProps({
        targets: renderTargets(trx, draft.targets),
        priority: threadPriority(trx, { patient_id: draft.patient_id, manual_priority: draft.priority }),
      }),
    }))
  },
  async countForEmployees(trx: TrxOrDbOrQueryCreator, { employee_ids }: { employee_ids: string[] }): Promise<number> {
    const { count } = await trx.selectFrom('message_drafts')
      .where('employment_id', 'in', employee_ids)
      .select((eb) => eb.fn.countAll().as('count'))
      .executeTakeFirstOrThrow()
    return Number(count)
  },
  async findById(
    trx: TrxOrDbOrQueryCreator,
    { draft_id }: { draft_id: string },
  ): Promise<undefined | RenderedMessageDraft> {
    const draft = await baseQuery(trx)
      .where('message_drafts.id', '=', draft_id)
      .executeTakeFirst()

    if (!draft) return

    return {
      ...draft,
      targets: await renderTargets(trx, draft.targets),
    }
  },
  // Of these drafts, only those the viewer wrote
  remove(trx: TrxOrDbOrQueryCreator, { draft_ids, employee_ids }: { draft_ids: string[]; employee_ids: string[] }) {
    return trx.deleteFrom('message_drafts')
      .where('id', 'in', draft_ids)
      .where('employment_id', 'in', employee_ids)
      .execute()
  },
  // Whether the draft may be opened and saved by this employee: it's theirs, or not saved yet
  async isOpenTo(trx: TrxOrDbOrQueryCreator, { draft_id, employment_id }: { draft_id: string; employment_id: string }): Promise<boolean> {
    const someone_elses = await trx.selectFrom('message_drafts')
      .where('id', '=', draft_id)
      .where('employment_id', '!=', employment_id)
      .select('id')
      .executeTakeFirst()
    return !someone_elses
  },
  removeById(
    trx: TrxOrDbOrQueryCreator,
    draft_id: string,
  ) {
    return trx
      .deleteFrom('message_drafts')
      .where('id', '=', draft_id)
      .execute()
  },
  save(
    trx: TrxOrDbOrQueryCreator,
    {
      message_draft_id,
      targets = {},
      // Cleared when the form no longer submits a patient
      patient_id = null,
      ...rest
    }: {
      message_draft_id: string
      body: MessageBody
      patient_id?: string | null
      priority?: MessagePriority | null
      targets?: {
        organization?: string[]
        employee?: string[]
        role?: string[]
        organization_category?: string[]
        locality?: string[]
        administrative_area_level_1?: string[]
        administrative_area_level_2?: string[]
      }
      employment_id: string
    },
  ): Promise<{ success: true }> {
    const updates = { ...rest, patient_id }
    const draft_targets: InsertObject<DB, 'message_draft_targets'>[] = entries(
      targets,
    )
      .flatMap(([target_type, target_strings = []]) => {
        const by_uuid = BY_TARGET_UUID.has(target_type)
        return target_strings.map((target_string) => ({
          message_draft_id,
          target_type,
          target_uuid: by_uuid ? target_string : null,
          target_value: by_uuid ? null : target_string,
        }))
      })

    return trx.with('inserting_draft', (qb) =>
      qb.insertInto('message_drafts')
        .values({
          id: message_draft_id,
          ...updates,
        })
        .onConflict((oc) => oc.column('id').doUpdateSet(updates)))
      .with(
        'removing_existing_targets',
        (qb) =>
          qb.deleteFrom('message_draft_targets')
            .where('message_draft_id', '=', message_draft_id),
      ).with(
        'inserting_new_targets',
        (qb) => draft_targets.length ? qb.insertInto('message_draft_targets').values(draft_targets) : blankSelection(qb),
      )
      .selectNoFrom([
        success_true,
      ])
      .executeTakeFirstOrThrow()
  },
}
