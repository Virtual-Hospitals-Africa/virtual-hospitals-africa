import { ComponentChildren } from 'preact'
import type { ConsultationMedication } from '../../shared/consultation/prescriptions.ts'
import type { ConsultationOrder } from '../../shared/consultation/orders.ts'
import { longDate } from '../../shared/consultation/dates.ts'
import type { FindingRecord } from '../../shared/routine_findings.ts'
import type { RenderedDiagnosisWithHistory } from '../../types.ts'
import capitalize from '../../util/capitalize.ts'
import compact from '../../util/compact.ts'
import { todayISOInJohannesburg } from '../../util/date.ts'
import { diagnosisName, evidenceSummary } from './Diagnoses.tsx'
import { medicationSummary } from './Medications.tsx'
import { orderSummary } from './Orders.tsx'

type SummaryItem = { id: string; title: string; detail: ComponentChildren }

function SummarySection({ id, title, items }: { id: string; title: string; items: SummaryItem[] }) {
  if (!items.length) return null
  return (
    <section id={id} className='flex flex-col gap-2.5 rounded-lg border border-gray-200 bg-white p-4 md:max-w-xl'>
      <h3 className='text-base font-semibold leading-[22px] text-gray-800'>{title}</h3>
      <ul className='flex flex-col gap-2.5'>
        {items.map((item) => (
          <li key={item.id} className='flex flex-col gap-0.5'>
            <span className='text-sm font-medium leading-5 text-gray-800'>{item.title}</span>
            {item.detail && <span className='text-xs text-gray-500'>{item.detail}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function findingItem({ id, displays: { finding, value } }: FindingRecord): SummaryItem {
  return { id, title: finding, detail: typeof value === 'string' ? value : value?.title }
}

function diagnosisItem(diagnosis: RenderedDiagnosisWithHistory): SummaryItem {
  const { current, certainty, previous_certainty } = diagnosis
  const certainty_change = compact([capitalize(certainty), previous_certainty && `(was ${previous_certainty})`]).join(' ')
  return {
    id: current.id,
    title: diagnosisName(diagnosis),
    detail: compact([certainty_change, evidenceSummary(diagnosis)]).join(' · '),
  }
}

export function ConsultationSummary({ findings, diagnoses, medications, orders, health_worker_name, organization_name }: {
  findings: FindingRecord[]
  diagnoses: RenderedDiagnosisWithHistory[]
  medications: ConsultationMedication[]
  orders: ConsultationOrder[]
  health_worker_name: string
  organization_name: string
}) {
  return (
    <div className='flex flex-col gap-2'>
      <header className='px-2 pb-1 md:px-0 md:pt-4'>
        <h2 className='text-base font-semibold leading-[22px] text-gray-800'>Summary of this consultation</h2>
        <p className='text-xs text-gray-600'>{longDate(todayISOInJohannesburg())} · {health_worker_name} · {organization_name}</p>
      </header>
      <SummarySection id='summary-findings' title='Findings' items={findings.map(findingItem)} />
      <SummarySection id='summary-diagnoses' title='Diagnoses' items={diagnoses.map(diagnosisItem)} />
      <SummarySection
        id='summary-prescriptions'
        title='Prescriptions'
        items={medications.map((medication) => ({ id: medication.id, title: medication.title, detail: medicationSummary(medication) }))}
      />
      <SummarySection
        id='summary-orders'
        title='Orders'
        items={orders.map((order) => ({ id: order.id, title: order.orderable.name, detail: orderSummary(order) }))}
      />
    </div>
  )
}
