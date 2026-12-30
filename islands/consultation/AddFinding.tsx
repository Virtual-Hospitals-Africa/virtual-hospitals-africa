import { useSignal } from '@preact/signals'
import { Button } from '../../components/library/Button.tsx'
import { CancelSave } from '../../components/library/modals/CancelSave.tsx'
import { ClinicalFindingPostBody } from '../../shared/clinical_finding_post.ts'
import { ConsultationMeasurementPostBody, ConsultationMeasurementSearchResult, consultationMeasurementUnits } from '../../shared/consultation/measurements.ts'
import { EnteredFinding, SnomedWarningSignSearchResult } from '../../types.ts'
import { FindingModal } from '../finding/Modal.tsx'
import { asEntered, asFindingModalMetadata } from '../finding/modal_metadata.ts'
import { RemoveFindingSymbol } from '../finding/RemoveFindingSymbol.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { SearchModal } from '../SearchModal.tsx'
import { useSave } from '../useSave.ts'

type FindingToEnter = {
  sign: SnomedWarningSignSearchResult
  entered: EnteredFinding
  // The record this is an edit of
  record_id?: string
}

type MeasurementToEnter = Pick<ConsultationMeasurementSearchResult, 'vital' | 'name'> & {
  value?: string
  systolic?: string
  diastolic?: string
  record_id?: string
}

export type FindingBeingEdited =
  | { type: 'finding' } & FindingToEnter
  | { type: 'measurement' } & MeasurementToEnter

type AddFindingProps = {
  search_route: string
  findings_route: string
  clinical_finding_route: string
  measurement_route: string
  editing: FindingBeingEdited | null
}

function MeasurementField({ id, label, value, units }: { id: string; label: string; value?: string; units: string }) {
  return (
    <TextInput
      id={id}
      name={id}
      label={label}
      value={value}
      suffix={units}
      inputmode='decimal'
      pattern='\d*(\.\d+)?'
      required
    />
  )
}

function MeasurementModalContents({ measurement, onSave, onCancel, onRemove }: {
  measurement: MeasurementToEnter
  onSave(body: ConsultationMeasurementPostBody): void
  onCancel(): void
  onRemove(record_id: string): void
}) {
  const { vital, name, record_id } = measurement
  const units = consultationMeasurementUnits(vital)
  const id = 'measurement-form'

  return (
    <StandardModalForm
      id={id}
      title={name}
      onSubmit={() => {
        const form = document.getElementById(id)
        if (!(form instanceof HTMLFormElement)) return
        const entered: Record<string, string> = {}
        new FormData(form).forEach((value, key) => {
          entered[key] = String(value)
        })
        onSave({ ...entered, vital, altered_record_id: record_id })
      }}
      footer={record_id
        ? <CancelSave save_id='measurement-modal-save' onRemove={() => onRemove(record_id)} removing={name} />
        : <CancelSave save_id='measurement-modal-save' onCancel={onCancel} />}
    >
      {vital === 'blood_pressure'
        ? (
          <>
            <MeasurementField id='systolic' label='Systolic' value={measurement.systolic} units={units} />
            <MeasurementField id='diastolic' label='Diastolic' value={measurement.diastolic} units={units} />
          </>
        )
        : <MeasurementField id='value' label='Value' value={measurement.value} units={units} />}
    </StandardModalForm>
  )
}

/*
  Adds a finding: one is searched for, then its details are asked for, in the finding modal or, for a
  measurement, as its value. Editing opens on those details, and saving replaces the record while
  removing it marks it as entered in error. The findings page is then loaded anew, as it now stands.
*/
export default function AddFinding(
  { search_route, findings_route, clinical_finding_route, measurement_route, editing }: AddFindingProps,
) {
  const searching = useSignal(false)
  const finding = useSignal<FindingToEnter | null>(editing?.type === 'finding' ? editing : null)
  const measurement = useSignal<MeasurementToEnter | null>(editing?.type === 'measurement' ? editing : null)
  const save = useSave({
    then_visit: findings_route,
    onFailure() {
      finding.value = null
      measurement.value = null
    },
  })

  function remove(record_id: string) {
    save(`${findings_route}/${record_id}/remove`, {})
  }

  function onSaveFinding(entered: EnteredFinding | typeof RemoveFindingSymbol) {
    const to_enter = finding.value
    if (!to_enter) return
    if (entered === RemoveFindingSymbol) {
      if (to_enter.record_id) remove(to_enter.record_id)
      finding.value = null
      return
    }
    const unchanged = to_enter.record_id && to_enter.entered.s_expression === entered.s_expression
    if (unchanged) {
      finding.value = null
      return
    }
    const body: ClinicalFindingPostBody = {
      finding_id: crypto.randomUUID(),
      s_expression: entered.s_expression,
      priority_level: entered.priority,
      altered_record_id: to_enter.record_id,
    }
    save(clinical_finding_route, body)
  }

  return (
    <>
      <Button id='add-finding' type='button' size='sm' className='px-4!' onClick={() => searching.value = true}>+ Add</Button>
      <SearchModal<SnomedWarningSignSearchResult | ConsultationMeasurementSearchResult>
        open={searching.value}
        title='Add finding'
        placeholder='Search findings'
        search_route={search_route}
        onClose={() => searching.value = false}
        onSelect={(result) => {
          searching.value = false
          if ('vital' in result) {
            measurement.value = result
          } else {
            finding.value = { sign: result, entered: asEntered(result) }
          }
        }}
      />
      <FindingModal
        finding={finding.value && {
          metadata: asFindingModalMetadata(finding.value.sign),
          entered: finding.value.entered,
          just_checked: !finding.value.record_id,
        }}
        onSave={onSaveFinding}
        onClose={() => finding.value = null}
      />
      <StandardModal open={!!measurement.value} onClose={() => measurement.value = null}>
        {measurement.value && (
          <MeasurementModalContents
            measurement={measurement.value}
            onSave={(body) => save(measurement_route, body)}
            onCancel={() => measurement.value = null}
            onRemove={remove}
          />
        )}
      </StandardModal>
    </>
  )
}
