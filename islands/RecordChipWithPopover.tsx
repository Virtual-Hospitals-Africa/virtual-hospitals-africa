import { ComponentChildren } from 'preact'
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { recordChipClassName } from '../components/drawer-v4/recordChipClassName.ts'
import { RecordPanelInContext } from '../components/messaging/MessagingRecordPanel.tsx'
import { RenderedRecordRelativeToHealthWorker } from '../types.ts'
import cls from '../util/cls.ts'
import { MENTION_DRAG_TYPE, recordMention } from '../shared/message_body.ts'

export function RecordChipWithPopover({
  record,
  organization_id,
  id,
  className = recordChipClassName(record),
  // Only findings can be mentioned in a message for now
  draggable = record.type === 'finding',
  children = record.displays.full,
  ...button_props
}: {
  record: RenderedRecordRelativeToHealthWorker
  organization_id: string
  id?: string
  className?: string
  draggable?: boolean
  children?: ComponentChildren
  title?: string
  'data-state'?: string
}) {
  return (
    <Popover
      className='relative inline record-chip'
      id={id}
      // Headless UI's button cancels the mouse press, which stops the chip being dragged.
      // Kept from it, the press can start a drag, and the popover still opens on the click.
      onMouseDownCapture={(event: MouseEvent) => event.stopPropagation()}
    >
      <PopoverButton
        {...button_props}
        className={cls(className, draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer')}
        // Dropped on a message being written, the record becomes a mention in it
        draggable={draggable}
        onDragStart={(event: DragEvent) => draggable && event.dataTransfer?.setData(MENTION_DRAG_TYPE, JSON.stringify(recordMention(record)))}
      >
        {children}
      </PopoverButton>
      <PopoverPanel anchor={{ to: 'bottom start', gap: 8, padding: 8 }} className='panel z-50 transition duration-100 ease-out'>
        <RecordPanelInContext record={record} organization_id={organization_id} />
      </PopoverPanel>
    </Popover>
  )
}
