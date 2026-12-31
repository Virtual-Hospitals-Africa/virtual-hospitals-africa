import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { recordChipClassName } from '../components/drawer-v4/recordChipClassName.ts'
import { RecordPanelInContext } from '../components/messaging/MessagingRecordPanel.tsx'
import { RenderedRecordRelativeToHealthWorker } from '../types.ts'
import { hyphenate } from '../util/hyphenate.ts'
import cls from '../util/cls.ts'
import { MENTION_DRAG_TYPE, recordMention } from '../shared/message_body.ts'

export function RecordChipWithPopover({
  record,
  organization_id,
}: {
  record: RenderedRecordRelativeToHealthWorker
  organization_id: string
}) {
  // Only findings can be mentioned in a message for now
  const draggable = record.type === 'finding'
  return (
    <Popover
      className='relative record-chip'
      id={'record-chip-' + hyphenate(record.displays.full)}
      // Headless UI's button cancels the mouse press, which stops the chip being dragged.
      // Kept from it, the press can start a drag, and the popover still opens on the click.
      onMouseDownCapture={(event: MouseEvent) => event.stopPropagation()}
    >
      <PopoverButton
        className={cls(recordChipClassName(record), draggable && 'cursor-grab active:cursor-grabbing')}
        // Dropped on a message being written, the record becomes a mention in it
        draggable={draggable}
        onDragStart={(event: DragEvent) => draggable && event.dataTransfer?.setData(MENTION_DRAG_TYPE, JSON.stringify(recordMention(record)))}
      >
        {record.displays.full}
      </PopoverButton>
      <PopoverPanel anchor={{ to: 'bottom start', gap: 8, padding: 8 }} className='panel z-50 transition duration-100 ease-out'>
        <RecordPanelInContext record={record} organization_id={organization_id} />
      </PopoverPanel>
    </Popover>
  )
}
