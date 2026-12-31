import { RenderedMessageDraft, RenderedPatient } from '../../types.ts'
import Form from '../library/Form.tsx'
import { Button } from '../library/Button.tsx'
import MessageEditor from '../../islands/messaging/drafts/MessageEditor.tsx'
import { TargetsRow } from '../../islands/messaging/drafts/TargetsRow.tsx'
import { groupByCategory } from '../../shared/message_targets.ts'
import { DraftAutosave } from '../../islands/messaging/drafts/DraftAutosave.tsx'
import { DraftSubject, SAVE_DRAFT_BUTTON_ID } from '../../islands/messaging/drafts/DraftSubject.tsx'
import { Priority } from '../../shared/priorities.ts'
import { messageBodyFromText, MessageMentionAttrs } from '../../shared/message_body.ts'

export type DraftProps = {
  draft?: Partial<RenderedMessageDraft>
  // Rather than a new one, kept only once something is written in it
  already_saved: boolean
  patient?: RenderedPatient
  // The live priority of the patient's open encounter, shown in place of choosing one
  patient_priority?: Priority | null
  // What can be @mentioned, from the patient's records
  mention_options?: MessageMentionAttrs[]
}

// Posts to this page. With buttons named "action", general.js can't read the form's own address,
// as form.action is then the buttons, so each button says where it posts.
const THIS_PAGE = '?'

export default function MessageDraft({ draft = {}, already_saved, patient, patient_priority = null, mention_options = [] }: DraftProps) {
  const priority = draft.priority ?? 'Emergency'
  const body = draft.body ?? messageBodyFromText('')

  const targets = groupByCategory(draft.targets || [])

  return (
    <div class='max-w-6xl mx-auto p-8'>
      <Form
        method='POST'
        class='bg-white shadow-sm rounded-lg'
      >
        <div class='space-y-0'>
          <DraftSubject patient={patient} patient_priority={patient_priority} initial_priority={priority} />

          {/* Regions Row */}
          <TargetsRow
            label='Regions'
            message_target_category='regions'
            targets={targets.get('regions') || []}
          />

          {/* Facilities Row */}
          <TargetsRow
            label='Facilities'
            message_target_category='organizations'
            targets={targets.get('organizations') || []}
          />

          {/* Recipients Row */}
          <TargetsRow
            label='Recipients'
            message_target_category='health_workers'
            targets={targets.get('health_workers') || []}
          />

          {/* Concerning Row */}
          {
            /* <div class='flex items-center gap-2 px-6 py-3 border-b border-gray-200'>
            <label class='text-sm text-gray-700 w-24 flex-shrink-0'>
              Concerning
            </label>
            <div class='flex flex-wrap gap-2 flex-1'>
              {concerning.map((item) => (
                <RemovableChip
                  key={item}
                  name={`targets.concerning.${item}`}
                  display={item}
                  remove={() => {}}
                />
              ))}
            </div>
          </div> */
          }

          {/* Message Body with Toolbar */}
          <div class='px-6 py-4'>
            <MessageEditor
              name='body'
              initial_body={body}
              mention_options={mention_options}
            />
          </div>

          {/* Action Buttons */}
          <div class='flex justify-end gap-3 px-6 py-4'>
            <DraftAutosave already_saved={already_saved} />
            <Button
              type='submit'
              name='action'
              formaction={THIS_PAGE}
              value='save_draft'
              id={SAVE_DRAFT_BUTTON_ID}
              variant='secondary'
            >
              Save to drafts
            </Button>
            <Button
              type='submit'
              name='action'
              formaction={THIS_PAGE}
              value='send_message'
              variant='primary'
            >
              Send Message
            </Button>
          </div>
        </div>
      </Form>
    </div>
  )
}
