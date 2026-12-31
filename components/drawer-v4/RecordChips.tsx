import { RenderedRecordRelativeToHealthWorker } from '../../types.ts'
import { hyphenate } from '../../util/hyphenate.ts'
import { RecordChipWithPopover } from '../../islands/RecordChipWithPopover.tsx'

export function RecordChips(
  { records, organization_id }: {
    records: RenderedRecordRelativeToHealthWorker[]
    organization_id: string
  },
) {
  if (!records.length) return null
  return (
    <div className='box-border content-center flex flex-wrap gap-1 items-center justify-start px-px py-0 shrink-0 w-full'>
      {records.map((record) => (
        <RecordChipWithPopover
          key={record.id}
          id={'record-chip-' + hyphenate(record.displays.full)}
          record={record}
          organization_id={organization_id}
        />
      ))}
    </div>
  )
}
