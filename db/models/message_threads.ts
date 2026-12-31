import { assert } from 'std/assert/assert.ts'
import { sql } from 'kysely'
import type { MessagePriority } from '../../db.d.ts'
import {
  IdSelection,
  RenderedEmployee,
  RenderedHealthWorker,
  RenderedMessage,
  RenderedMessageThreadParticipant,
  RenderedMessageThreadWithAllMessages,
  RenderedMessageThreadWithMostRecentMessage,
  TrxOrDbOrQueryCreator,
  UnreadSummary,
} from '../../types.ts'
import { jsonArrayFrom, success_true } from '../helpers.ts'
import { employees } from './employees.ts'
import { type IntermediateMessage, messages } from './messages.ts'
import { promiseProps } from '../../util/promiseProps.ts'
import { assertOr404 } from '../../util/assertOr.ts'
import { base, QueryResult } from './_base.ts'
import generateUUID from '../../util/uuid.ts'
import isString from '../../util/isString.ts'
import { exists } from '../../util/exists.ts'
import matching from '../../util/matching.ts'
import { employeeDisplay } from '../../util/healthWorkerDisplay.ts'
import { pMap } from '../../util/inParallel.ts'
import zip from '../../util/zip.ts'
import { patient_encounters } from './patient_encounters.ts'
import { patients } from './patients.ts'
import { higherPriority, type Priority } from '../../shared/priorities.ts'
import type { MessageContents } from '../../shared/message_contents.ts'

function baseQuery(
  trx: TrxOrDbOrQueryCreator,
  opts: {
    thread_id?: string | string[] | IdSelection
    message_id?: string | string[] | IdSelection
    employee_ids?: string[]
    // Threads about this patient
    patient_id?: string
  },
) {
  return trx
    .selectFrom('message_threads')
    .selectAll('message_threads')
    .select((eb) =>
      jsonArrayFrom(
        eb.selectFrom('message_thread_participants as participants')
          .whereRef('participants.thread_id', '=', 'message_threads.id')
          .select([
            'participants.id as participant_id',
            'participants.table_name',
            'participants.row_id',
            'participants.archived_at',
          ]),
      ).as('participants')
    )
    .$if(!!opts.thread_id, (qb) =>
      qb.where(
        'message_threads.id',
        'in',
        isString(opts.thread_id) ? [opts.thread_id!] : opts.thread_id!,
      ))
    .$if(!!opts.patient_id, (qb) => qb.where('message_threads.patient_id', '=', opts.patient_id!))
    .$if(!!opts.message_id, (qb) =>
      qb.where(
        'message_threads.id',
        'in',
        trx.selectFrom('messages')
          .where(
            'messages.id',
            'in',
            isString(opts.message_id) ? [opts.message_id!] : opts.message_id!,
          )
          .select('thread_id')
          .distinct(),
      ))
    .$if(!!opts.employee_ids, (qb) => {
      const distinct_thread_ids_of_health_worker = trx.selectFrom(
        'message_thread_participants',
      ).where(
        (eb) =>
          eb.or(
            opts.employee_ids!.map((employee_id) =>
              eb.and([
                eb('message_thread_participants.table_name', '=', 'employment'),
                eb('message_thread_participants.row_id', '=', employee_id),
              ])
            ),
          ),
      )
        .select('message_thread_participants.thread_id')
        .distinct()

      return qb.where(
        'message_threads.id',
        'in',
        distinct_thread_ids_of_health_worker,
      )
    })
}

type IntermediateMessageThread = QueryResult<typeof baseQuery>

// The threads the viewer takes part in
function threadIdsOf(trx: TrxOrDbOrQueryCreator, employee_ids: string[]) {
  return trx.selectFrom('message_thread_participants')
    .where('message_thread_participants.table_name', '=', 'employment')
    .where('message_thread_participants.row_id', 'in', employee_ids)
    .select('message_thread_participants.thread_id')
}

// The viewer's own participants in the threads, so inbox actions only ever touch their own place in them
function myParticipantIds(trx: TrxOrDbOrQueryCreator, { thread_ids, employee_ids }: { thread_ids: string[]; employee_ids: string[] }) {
  return trx.selectFrom('message_thread_participants')
    .where('message_thread_participants.thread_id', 'in', thread_ids)
    .where('message_thread_participants.table_name', '=', 'employment')
    .where('message_thread_participants.row_id', 'in', employee_ids)
    .select('message_thread_participants.id')
}

function renderedParticipants(
  participants: IntermediateMessageThread['participants'],
  my_participant: IntermediateMessageThread['participants'][0],
  employees_list: RenderedEmployee[],
): RenderedMessageThreadParticipant[] {
  return participants.map((participant) => {
    assert(participant.table_name === 'employment')
    const employee = exists(
      employees_list.find(matching({ employee_id: participant.row_id })),
    )
    return {
      participant_type: 'employee',
      participant_id: participant.participant_id,
      href: employee.href,
      is_me: participant === my_participant,
      is_system: false,
      ...employeeDisplay(employee),
    }
  })
}

function renderedMessage(
  { reads, is_from_system, sender_participant_id, ...message }: IntermediateMessage,
  my_participant: IntermediateMessageThread['participants'][0],
  rendered_participants: RenderedMessageThreadParticipant[],
): RenderedMessage {
  return {
    ...message,
    read_by_me_at: reads.find((read) => read.participant_id === my_participant.participant_id)
      ?.read_at || null,
    read_by_others: reads.filter((read) => read.participant_id !== my_participant.participant_id),
    sender: is_from_system
      ? {
        is_system: true as const,
        display: 'System',
        participant_type: 'system' as const,
      }
      : rendered_participants.find((p) => p.participant_id === sender_participant_id)!,
  }
}

// An admin thread's priority is set by its sender. A patient thread's is that of the patient's
// open encounter, read live so it reflects any upgrade or downgrade since the thread started.
export async function threadPriority(
  trx: TrxOrDbOrQueryCreator,
  { patient_id, manual_priority }: { patient_id: string | null; manual_priority: MessagePriority | null },
): Promise<Priority | null> {
  if (!patient_id) return manual_priority
  const open_encounter = await patient_encounters.getFirstOpen(trx, { patient_id })
  return open_encounter?.priority?.name ?? null
}

export const message_threads = base({
  top_level_table: 'message_threads' as const,
  baseQuery,
  formatResult: (x: IntermediateMessageThread): IntermediateMessageThread => x,
  async create(
    trx: TrxOrDbOrQueryCreator,
    { sender, recipients, subject, initial_message }: {
      sender: {
        table_name: string
        row_id: string
      }
      recipients: {
        table_name: string
        row_id: string
      }[]
      // A patient, whose priority is calculated live, or a manually set priority for admin threads
      subject: { patient_id: string } | { manual_priority: MessagePriority }
      initial_message: {
        contents: MessageContents
        body_text: string
      }
    },
  ) {
    assert(recipients.length, 'A thread needs at least one recipient')
    const thread_id = generateUUID()
    const sender_participant_id = generateUUID()
    const recipient_participant_ids = recipients.map(() => generateUUID())
    const initial_message_id = generateUUID()

    const { success } = await trx.with(
      'inserting_thread',
      (qb) =>
        qb.insertInto('message_threads')
          .values({ id: thread_id, ...subject }),
    ).with(
      'inserting_sender',
      (qb) =>
        qb.insertInto('message_thread_participants')
          .values({
            thread_id,
            ...sender,
            id: sender_participant_id,
          }),
    ).with('inserting_recipients', (qb) =>
      qb.insertInto(
        'message_thread_participants',
      )
        .values(recipients.map((recipient, i) => ({
          thread_id,
          ...recipient,
          id: recipient_participant_ids[i],
        })))).with('inserting_message', (qb) =>
        qb.insertInto('messages')
          .values({
            id: initial_message_id,
            thread_id,
            sender_participant_id: sender_participant_id,
            // pg would send an array as a Postgres array rather than JSON
            body: JSON.stringify(initial_message.contents),
            body_text: initial_message.body_text,
          })).with('reading_message', (qb) =>
        // Whoever writes a message has read it
        qb.insertInto('message_reads')
          .values({ message_id: initial_message_id, participant_id: sender_participant_id })).selectNoFrom([
        success_true,
      ])
      .executeTakeFirstOrThrow()

    assert(success)

    return {
      thread_id,
      sender_participant_id,
      recipient_participant_ids,
      initial_message_id,
    }
  },
  async getOneForHealthWorker(
    trx: TrxOrDbOrQueryCreator,
    health_worker: RenderedHealthWorker,
    message_thread_id: string | IdSelection,
  ): Promise<RenderedMessageThreadWithAllMessages> {
    const employee_ids = health_worker.organizations.map((e) => e.employment_id)

    assert(employee_ids.length, 'Must complete onboarding first')

    const { thread, raw_messages, raw_employees } = await promiseProps({
      // None when the viewer isn't in the thread, which is a 404
      thread: message_threads.findOneOptional(trx, {
        employee_ids,
        thread_id: message_thread_id,
      }),
      raw_messages: messages.findAll(trx, {
        thread_id: message_thread_id,
      }),
      raw_employees: employees.getByIds(
        trx,
        trx.selectFrom('message_thread_participants')
          .where(
            'message_thread_participants.thread_id',
            '=',
            message_thread_id,
          )
          .where('message_thread_participants.table_name', '=', 'employment')
          .select('message_thread_participants.row_id as id')
          .distinct(),
      ),
    })

    assertOr404(thread, `No thread ${message_thread_id}`)
    const priority = await threadPriority(trx, thread)

    const my_participant = exists(thread.participants.find(
      (participant) => employee_ids.includes(participant.row_id),
    ))

    const rendered_participants_list = renderedParticipants(
      thread.participants,
      my_participant,
      raw_employees,
    )

    const rendered_messages = raw_messages.map(
      (message) => renderedMessage(message, my_participant, rendered_participants_list),
    )

    return {
      ...thread,
      priority,
      participant_id: my_participant.participant_id,
      my_employment_id: my_participant.row_id,
      participants: rendered_participants_list,
      messages: rendered_messages,
    }
  },
  // The viewer's inbox, or the threads they archived, or with 'any' both, as when a message arrives in one
  async getForHealthWorker(
    trx: TrxOrDbOrQueryCreator,
    health_worker: RenderedHealthWorker,
    { archived = false, thread_ids: only_thread_ids, patient_id }: { archived?: boolean | 'any'; thread_ids?: string[]; patient_id?: string } = {},
  ): Promise<RenderedMessageThreadWithMostRecentMessage[]> {
    const employee_ids = health_worker.organizations.map((e) => e.employment_id)

    assert(employee_ids.length, 'Must complete onboarding first')

    if (only_thread_ids && !only_thread_ids.length) return []
    const threads = await message_threads.findAll(trx, { employee_ids, thread_id: only_thread_ids, patient_id })
    const thread_ids = threads.map((t) => t.id)
    const patient_ids = [...new Set(threads.flatMap(({ patient_id }) => patient_id ? [patient_id] : []))]

    const { most_recent_messages_raw, priorities, raw_employees, thread_patients } = await promiseProps({
      // TODO: do this via rank and get all of this down to one round trip
      most_recent_messages_raw: pMap(
        threads,
        (thread) => messages.findFirst(trx, { thread_id: thread.id }),
      ),
      priorities: pMap(threads, (thread) => threadPriority(trx, thread)),
      raw_employees: thread_ids.length
        ? employees.getByIds(
          trx,
          trx.selectFrom('message_thread_participants')
            .where('message_thread_participants.thread_id', 'in', thread_ids)
            .where('message_thread_participants.table_name', '=', 'employment')
            .select('message_thread_participants.row_id as id')
            .distinct(),
        )
        : Promise.resolve([]),
      // Who each patient thread is about, named as anywhere else, even before their registration is complete
      thread_patients: patient_ids.length ? patients.getByIds(trx, patient_ids, { include_incomplete_registration: true }) : Promise.resolve([]),
    })

    const inbox = Array.from(
      zip(zip(threads, most_recent_messages_raw), priorities).flatMap(
        ([[thread, message], priority]): RenderedMessageThreadWithMostRecentMessage[] => {
          const my_participant = exists(thread.participants.find(
            (participant) => employee_ids.includes(participant.row_id),
          ))
          // Archived threads stay out of the inbox until someone writes in them again
          const is_archived = !!my_participant.archived_at && new Date(message.created_at) <= new Date(my_participant.archived_at)
          if (archived !== 'any' && is_archived !== archived) return []

          const rendered_participants_list = renderedParticipants(
            thread.participants,
            my_participant,
            raw_employees,
          )

          const most_recent_message = renderedMessage(
            message,
            my_participant,
            rendered_participants_list,
          )

          const patient = thread.patient_id ? thread_patients.find(({ id }) => id === thread.patient_id) : undefined

          return [{
            ...thread,
            priority,
            participant_id: my_participant.participant_id,
            participants: rendered_participants_list,
            most_recent_message,
            patient: patient ? { id: patient.id, name: patient.name } : null,
          }]
        },
      ),
    )
    // Newest conversation first, as in any inbox
    return inbox.sort((a, b) => new Date(b.most_recent_message.created_at).getTime() - new Date(a.most_recent_message.created_at).getTime())
  },
  // Hides the threads from the viewer's inbox only. The others in them still see them.
  async archive(trx: TrxOrDbOrQueryCreator, opts: { thread_ids: string[]; employee_ids: string[] }) {
    await trx.updateTable('message_thread_participants')
      // The database's clock, as messages' created_at is, so a later reply always brings the thread back
      .set({ archived_at: sql`now()` })
      .where('id', 'in', myParticipantIds(trx, opts))
      .execute()
  },
  // Back into the viewer's inbox
  async unarchive(trx: TrxOrDbOrQueryCreator, opts: { thread_ids: string[]; employee_ids: string[] }) {
    await trx.updateTable('message_thread_participants')
      .set({ archived_at: null })
      .where('id', 'in', myParticipantIds(trx, opts))
      .execute()
  },
  // Every message in the threads, as read by the viewer
  async markRead(trx: TrxOrDbOrQueryCreator, opts: { thread_ids: string[]; employee_ids: string[] }) {
    await trx.insertInto('message_reads')
      .columns(['message_id', 'participant_id'])
      .expression(
        trx.selectFrom('messages')
          .innerJoin('message_thread_participants as me', 'me.thread_id', 'messages.thread_id')
          .where('me.id', 'in', myParticipantIds(trx, opts))
          .where((eb) =>
            eb.not(eb.exists(
              eb.selectFrom('message_reads')
                .whereRef('message_reads.message_id', '=', 'messages.id')
                .whereRef('message_reads.participant_id', '=', 'me.id')
                .select('message_reads.id'),
            ))
          )
          .select(['messages.id as message_id', 'me.id as participant_id']),
      )
      // Another of the viewer's pages may be marking the same messages read at this moment
      .onConflict((oc) => oc.columns(['message_id', 'participant_id']).doNothing())
      .execute()
  },
  // The latest message in each thread, as not yet read by the viewer, so the thread shows as unread
  async markUnread(trx: TrxOrDbOrQueryCreator, opts: { thread_ids: string[]; employee_ids: string[] }) {
    await trx.deleteFrom('message_reads')
      .where('participant_id', 'in', myParticipantIds(trx, opts))
      .where(
        'message_id',
        'in',
        trx.selectFrom('messages')
          .where('messages.thread_id', 'in', opts.thread_ids)
          .distinctOn('messages.thread_id')
          .orderBy('messages.thread_id')
          .orderBy('messages.created_at', 'desc')
          .select('messages.id'),
      )
      .execute()
  },
  // The messages the viewer hasn't read in the threads their inbox shows as unread, and the highest priority
  // among those threads, as the Messaging link's bubble shows
  async unreadSummary(trx: TrxOrDbOrQueryCreator, { employee_ids }: { employee_ids: string[] }): Promise<UnreadSummary> {
    if (!employee_ids.length) return { unread_count: 0, highest_priority: null }
    const unread_threads = await trx.selectFrom('message_thread_participants as me')
      .innerJoin('message_threads', 'message_threads.id', 'me.thread_id')
      .innerJoinLateral(
        (eb) =>
          eb.selectFrom('messages')
            .whereRef('messages.thread_id', '=', 'me.thread_id')
            .orderBy('messages.created_at', 'desc')
            .limit(1)
            .select(['messages.id', 'messages.created_at'])
            .as('latest'),
        (join) => join.onTrue(),
      )
      .innerJoin('messages as unread', 'unread.thread_id', 'me.thread_id')
      .where('me.table_name', '=', 'employment')
      .where('me.row_id', 'in', employee_ids)
      // Archived threads stay out of the inbox until someone writes in them again
      .where((eb) => eb.or([eb('me.archived_at', 'is', null), eb('latest.created_at', '>', eb.ref('me.archived_at'))]))
      // A thread is unread while its latest message is
      .where((eb) =>
        eb.not(eb.exists(
          eb.selectFrom('message_reads')
            .whereRef('message_reads.message_id', '=', 'latest.id')
            .whereRef('message_reads.participant_id', '=', 'me.id')
            .select('message_reads.id'),
        ))
      )
      .where((eb) =>
        eb.not(eb.exists(
          eb.selectFrom('message_reads')
            .whereRef('message_reads.message_id', '=', 'unread.id')
            .whereRef('message_reads.participant_id', '=', 'me.id')
            .select('message_reads.id'),
        ))
      )
      .groupBy(['message_threads.id', 'message_threads.patient_id', 'message_threads.manual_priority'])
      .select((eb) => [
        'message_threads.patient_id',
        'message_threads.manual_priority',
        eb.fn.count<string>('unread.id').distinct().as('unread_count'),
      ])
      .execute()

    const priorities = await pMap(unread_threads, (thread) => threadPriority(trx, thread))
    return {
      unread_count: unread_threads.reduce((total, { unread_count }) => total + Number(unread_count), 0),
      highest_priority: priorities.reduce<Priority | null>((highest, priority) => higherPriority(highest, priority) ?? null, null),
    }
  },
  // The newest message in any of the viewer's threads, as where a page's live updates pick up from
  async newestMessageId(trx: TrxOrDbOrQueryCreator, { employee_ids }: { employee_ids: string[] }): Promise<string | null> {
    if (!employee_ids.length) return null
    const newest = await trx.selectFrom('messages')
      .where('messages.thread_id', 'in', threadIdsOf(trx, employee_ids))
      .orderBy('messages.created_at', 'desc')
      .select('messages.id')
      .limit(1)
      .executeTakeFirst()
    return newest?.id ?? null
  },
  // The messages sent in the viewer's threads after the given one, oldest first. None if the viewer can't see that one.
  messagesSince(trx: TrxOrDbOrQueryCreator, { employee_ids, after_message_id }: { employee_ids: string[]; after_message_id: string }) {
    const in_my_threads = threadIdsOf(trx, employee_ids)
    return trx.selectFrom('messages')
      .where('messages.thread_id', 'in', in_my_threads)
      .where('messages.created_at', '>', (eb) =>
        eb.selectFrom('messages as after')
          .where('after.id', '=', after_message_id)
          .where('after.thread_id', 'in', in_my_threads)
          .select('after.created_at'))
      .orderBy('messages.created_at')
      .select(['messages.id', 'messages.thread_id'])
      .execute()
  },
})
