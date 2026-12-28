import { Signal, useComputed, useSignal } from '@preact/signals'
import { useEffect, useMemo } from 'preact/hooks'
import { StandardModal, StandardModalForm } from '../StandardModal.tsx'
import { AddSchedule, ScheduleFields, useSchedules } from './Schedule.tsx'
import { Button } from '../../components/library/Button.tsx'
import FormGrid from '../../components/library/FormGrid.tsx'
import { PlusIcon } from '../../components/library/icons/heroicons/mini.tsx'
import { Select } from '../form/inputs/select.tsx'
import { TextInput } from '../form/inputs/text.tsx'
import { TextArea } from '../form/inputs/textarea.tsx'
import type { SelectedCondition } from '../triage/AdditionalChronicConditionsMultiSelect.tsx'
import type {
  CommonConditionAnswers,
  CommonConditionKey,
  MedicinalProductDetails,
  MedicinalProductOfMedication,
  MedicinalProductSearchResult,
  SingleScheduleDose,
} from '../../types.ts'
import type { Lang, SnomedConcept } from '../../shared/s_expression_schemas.ts'
import { medicationInFull } from '../../shared/medication_in_full.ts'
import {
  brandClinicalDrug,
  brandsMatching,
  chosenOf,
  detailsWithBrand,
  medicationChoices,
  narrowed,
  type SoldAs,
  soleBrandMatching,
  specificsChosen,
  strengthChoiceKey,
  unmatchedBrand,
} from '../../shared/medication_options.ts'
import { MedicationInFull, MedicationLines, medicationLines, strengthsDisplay } from '../../shared/medications.ts'
import { COMMON_CONDITIONS } from '../../shared/brief_history.ts'
import capitalize from '../../util/capitalize.ts'
import cls from '../../util/cls.ts'

const brands_route = '/app/snomed/medicinal-product-brands'

// How the patient takes a medication
type Taking = {
  taking: Lang['taking_medication']
  // The record of the condition it is taken for, when that was on record before
  taken_for_record_id: string | null
}

// A medication with its details entered, all there is to show of it, and what is needed to change it
export type EnteredMedication = MedicinalProductOfMedication & Taking & {
  in_full: MedicationInFull
  lines: MedicationLines
}

export type MedicationToEnter = {
  // One for each time the modal is opened, so that its contents start afresh
  key: string
  product: MedicinalProductSearchResult
  // What was entered before, when it is being changed
  before: Taking & { details: MedicinalProductDetails } | null
}

const NO_BRANDS: SoldAs = { brands: [], clinical_drugs: [] }

/*
  Fetched once per product for as long as the page lives. A medication can be recorded without its
  brand, so when they can't be fetched there are just none to choose from, and the failure is not
  cached.
*/
const brands_by_product = new Map<string, Promise<SoldAs>>()

function fetchBrands(medicinal_product_name: string): Promise<SoldAs> {
  const cached = brands_by_product.get(medicinal_product_name)
  if (cached) return cached
  const fetching = fetch(`${brands_route}?${new URLSearchParams({ name: medicinal_product_name })}`, {
    headers: { accept: 'application/json' },
  })
    .then(async (response): Promise<SoldAs> => {
      if (!response.ok) throw new Error(`${brands_route} responded ${response.status}: ${await response.text()}`)
      return response.json()
    })
    .catch((error) => {
      console.error(error)
      brands_by_product.delete(medicinal_product_name)
      return NO_BRANDS
    })
  brands_by_product.set(medicinal_product_name, fetching)
  return fetching
}

// The brands with the one chosen before among them, which they may lack when they couldn't be fetched
function including(details_before: MedicinalProductDetails | undefined, { brands, clinical_drugs }: SoldAs): SoldAs {
  const brand = details_before?.brand
  if (!brand || brands.some(({ medication_id }) => medication_id === brand.medication_id)) return { brands, clinical_drugs }
  const clinical_drug = brandClinicalDrug(details_before)
  return { brands: [...brands, brand], clinical_drugs: clinical_drug ? [...clinical_drugs, clinical_drug] : clinical_drugs }
}

/*
  The brands to choose from: none when one was already picked in the search. One chosen before is
  there from the start, so that it stays chosen while the others are fetched.
*/
function useBrands(
  { type, snomed_concept: { name } }: MedicinalProductSearchResult,
  details_before: MedicinalProductDetails | undefined,
): Signal<SoldAs> {
  const sold_as = useSignal(including(details_before, NO_BRANDS))
  useEffect(() => {
    let current = true
    if (type === 'medicinal product') {
      fetchBrands(name).then((fetched) => {
        if (current) sold_as.value = including(details_before, fetched)
      })
    }
    return () => {
      current = false
    }
  }, [type, name])
  return sold_as
}

/*
  A condition the patient has, which a medication may be taken for. A medication can only be
  for a condition on record, so these are the conditions the brief history page is recording:
  the common conditions answered Yes, and the additional chronic conditions, whether recorded
  before or selected just now. One recorded before comes with its record, which the medication is
  said to be taken for. One answered just now has none yet, and is found by its concept once it is
  recorded.
*/
type TakenForOption = SnomedConcept & { label: string; record_id: string | null }

// A condition already on record
type ExistingCondition = SnomedConcept & { record_id: string }

export type PatientConditions = {
  common_condition_answers: Signal<CommonConditionAnswers>
  // The record of each common condition whose most recent answer is Yes
  common_condition_record_ids: Partial<Record<CommonConditionKey, string>>
  // The additional chronic conditions selected just now
  selected_conditions: Signal<SelectedCondition[]>
  // The additional chronic conditions already on record
  existing_conditions: ExistingCondition[]
}

/*
  The condition a medication was said to be taken for, by its record. It may be one the page does not
  list, but one of the common conditions since answered otherwise is no longer one the patient has.
*/
function takenForBefore(
  { common_condition_answers }: PatientConditions,
  before: Taking | null,
): TakenForOption[] {
  const condition = before?.taking.taken_for?.snomed_concept
  if (!condition || !before?.taken_for_record_id) return []
  const { name, category } = condition
  const common = COMMON_CONDITIONS.find((common_condition) => common_condition.name === name)
  if (common && common_condition_answers.value[common.key] !== 'Yes') return []
  return [{ name, category, label: name, record_id: before.taken_for_record_id }]
}

function takenForOptions(patient_conditions: PatientConditions, before: Taking | null): TakenForOption[] {
  const { common_condition_answers, common_condition_record_ids, selected_conditions, existing_conditions } = patient_conditions
  const common: TakenForOption[] = COMMON_CONDITIONS
    .filter((condition) => common_condition_answers.value[condition.key] === 'Yes')
    .map((condition) => ({
      name: condition.name,
      category: condition.category,
      label: condition.label,
      record_id: common_condition_record_ids[condition.key] ?? null,
    }))

  const additional = [
    ...existing_conditions,
    ...selected_conditions.value.map((condition) => ({ ...condition, record_id: null })),
  ].map(({ name, category, record_id }) => ({ name, category, label: name, record_id }))

  const seen = new Set<string>()
  return [...common, ...additional, ...takenForBefore(patient_conditions, before)].filter(({ name, category }) => {
    const key = `${category}:${name}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// A detail there is no choice of, in an input of the same size so that nothing moves as the choices narrow
function ImpliedDetail({ label, className, display }: { label: string; className?: string; display: string }) {
  return <TextInput name={null} label={label} className={className} value={display} inputClassName='truncate' readonly />
}

type Choice = { value: string; display: string }

// A detail of the medication. With only one choice it is implied, so shown rather than asked, unless told otherwise.
function MedicationDetail({ id, label, className, choices, groups = [], chosen, single_is_implied = true, onChoose }: {
  id?: string
  label: string
  className?: string
  choices: Choice[]
  // The same choices in groups, whose labels are only shown when there are several
  groups?: { label: string; choices: Choice[] }[]
  chosen: string | null
  single_is_implied?: boolean
  onChoose(value: string | null): void
}) {
  const [implied, ...others] = choices
  if (single_is_implied && implied && !others.length) return <ImpliedDetail label={label} className={className} display={implied.display} />
  const asOption = ({ value, display }: Choice) => <option key={value} value={value} selected={chosen === value}>{display}</option>
  return (
    <Select
      id={id}
      name={null}
      label={label}
      className={className}
      disabled={!choices.length}
      onChange={(event) => onChoose(event.currentTarget.value || null)}
    >
      <option value=''>Select {label.toLowerCase()}</option>
      {groups.length > 1
        ? groups.map((group) => <optgroup key={group.label} label={group.label}>{group.choices.map(asOption)}</optgroup>)
        : choices.map(asOption)}
    </Select>
  )
}

function asChoice({ name }: SnomedConcept): Choice {
  return { value: name, display: name }
}

function asStrengthChoice(strength: SingleScheduleDose): Choice {
  return { value: strengthChoiceKey(strength), display: strengthsDisplay(strength) }
}

/*
  The details of a picked medication. A detail the medicinal product leaves no choice about
  (its only form, say) is shown, not asked. Everything asked is optional. The medication is
  entered as the most specific concept what is chosen pins down, see narrowed.
*/
function MedicationModalContents({ product: picked, before, patient_conditions, onEntered, onCancel }: Omit<MedicationToEnter, 'key'> & {
  patient_conditions: PatientConditions
  onEntered(medication: EnteredMedication): void
  onCancel(): void
}) {
  const sold_as = useBrands(picked, before?.details)
  const chosen_before = useMemo(() => before && chosenOf(before.taking, before.details), [])
  // The medication_id of the brand chosen here, rather than picked in the search
  const brand_id = useSignal<string | null>(before?.details.brand?.medication_id ?? null)
  const form = useSignal<string | null>(chosen_before?.form ?? null)
  const strength = useSignal<string | null>(chosen_before?.strength ?? null)
  const route = useSignal<string | null>(chosen_before?.route ?? null)
  const taken_for = useSignal(before?.taking.taken_for?.snomed_concept.name ?? '')
  const notes = useSignal(before?.taking.notes ?? '')

  const conditions = useComputed(() => takenForOptions(patient_conditions, before))

  // A brand comes in one form and strength, so choosing one implies them
  const details = useComputed((): MedicinalProductDetails => {
    if (picked.brand) return picked
    const { brands, clinical_drugs } = sold_as.value
    const brand = brands.find(({ medication_id }) => medication_id === brand_id.value) ?? null
    return detailsWithBrand(picked.options, brand, clinical_drugs)
  })
  const chosen = useComputed(() => ({ form: form.value, strength: strength.value, route: route.value }))
  const choices = useComputed(() => medicationChoices(details.value, chosen.value))

  // Narrowed by the form, route and strength chosen, but not by the brand, so that another can be chosen instead
  const specifics_chosen = useComputed(() => specificsChosen(picked.options, chosen.value))
  const brands_offered = useComputed(() => brandsMatching(picked.options, sold_as.value, specifics_chosen.value))

  // Choosing a strength that only one brand comes in chooses the brand, once the brands are fetched
  const strength_was_chosen = useSignal(false)
  const sole_brand_id = useComputed(() => soleBrandMatching(picked.options, sold_as.value, specifics_chosen.value)?.medication_id ?? null)
  useEffect(() => {
    if (strength_was_chosen.value && sole_brand_id.value) brand_id.value = sole_brand_id.value
  }, [sole_brand_id.value])

  /*
    The strength chosen stays so long as it comes in the form or route now chosen. It is given up
    when it doesn't, or when no longer choosing a form or route that the strength alone implies.
  */
  function chooseForm(name: string | null) {
    form.value = name
    route.value = null
    if (!specifics_chosen.value.doses || (choices.value.form?.name ?? null) !== name) strength.value = null
  }

  function chooseRoute(name: string | null) {
    route.value = name
    if (!specifics_chosen.value.doses || (choices.value.route?.name ?? null) !== name) strength.value = null
  }

  function chooseBrand(medication_id: string | null) {
    // Nothing but that brand is of the strength chosen, so without it all the strengths are to be chosen from again
    if (!medication_id && sole_brand_id.value) strength.value = null
    brand_id.value = medication_id
  }

  const dosage_units = useComputed(() => choices.value.dosage_units)
  const container = useComputed(() => details.value.brand?.container ?? null)
  const pack = useComputed(() => details.value.brand?.doses.type === 'multi' ? details.value.brand.doses : null)
  const pack_doses = useComputed(() => pack.value?.doses ?? [])
  const { schedule_entries, schedules } = useSchedules({ dosage_units, container, pack_doses, entered_before: before?.taking.schedules })

  // A condition since answered No or removed is no longer one the medication can be taken for
  const taken_for_condition = useComputed(() => conditions.value.find((condition) => condition.name === taken_for.value))

  const medication = useComputed(() =>
    narrowed({
      atom: 'medication',
      snomed_concept: { atom: 'snomed_concept', name: picked.snomed_concept.name, category: 'medicinal product' },
      form: choices.value.form && { atom: 'snomed_concept', ...choices.value.form },
      route: choices.value.route && { atom: 'snomed_concept', ...choices.value.route },
      doses: pack.value ?? choices.value.strength,
      medication_id: details.value.brand?.medication_id ?? null,
    }, details.value)
  )
  const in_full = useComputed(() => medicationInFull(medication.value, details.value))

  function entered(): EnteredMedication {
    const condition = taken_for_condition.value
    const taking: Lang['taking_medication'] = {
      atom: 'taking_medication',
      medication: medication.value,
      taken_for: condition
        ? {
          atom: 'condition',
          snomed_concept: { atom: 'snomed_concept', name: condition.name, category: condition.category },
          history: 'active',
          possible: false,
          negative: false,
        }
        : null,
      schedules: schedules.value,
      notes: notes.value.trim() || null,
    }
    return {
      product: picked,
      details: details.value,
      taking,
      taken_for_record_id: condition?.record_id ?? null,
      in_full: in_full.value,
      lines: medicationLines(in_full.value, taking.schedules),
    }
  }

  const { forms, strengths, strength_groups, routes, single_is_implied } = choices.value
  const unmatched_brand = unmatchedBrand(details.value)

  return (
    <StandardModalForm
      id='medication-modal'
      title={picked.name}
      subtitle={picked.brand?.detail}
      onSubmit={() => onEntered(entered())}
      footer={
        <>
          <Button variant='tertiary' className='flex-1' type='button' onClick={onCancel}>
            Cancel
          </Button>
          {before ? <Button id='medication-modal-save' variant='primary' className='flex-1' type='submit'>Save</Button> : (
            <Button
              id='medication-modal-add'
              variant='primary'
              className='flex-1'
              type='submit'
              left_icon={<PlusIcon className='h-4 w-4' />}
            >
              Add
            </Button>
          )}
        </>
      }
    >
      <FormGrid columns={2}>
        {unmatched_brand ? <ImpliedDetail label='Form' display={capitalize(unmatched_brand.form, { just_first: true })} /> : (
          <MedicationDetail
            id='medication-modal-form'
            label='Form'
            choices={forms.map(asChoice)}
            chosen={choices.value.form?.name ?? null}
            single_is_implied={single_is_implied.form}
            onChoose={chooseForm}
          />
        )}
        <MedicationDetail
          id='medication-modal-route'
          label='Route'
          choices={routes.map(asChoice)}
          chosen={choices.value.route?.name ?? null}
          single_is_implied={single_is_implied.route}
          onChoose={chooseRoute}
        />

        {/* A brand picked in the search is described in the title */}
        {!picked.brand && (
          <Select
            id='medication-modal-brand'
            name={null}
            label='Brand'
            // Its strength isn't asked, so it has the room to say it in full
            className={cls(details.value.brand && 'col-span-full')}
            disabled={!brands_offered.value.length}
            onChange={(event) => chooseBrand(event.currentTarget.value || null)}
          >
            <option value=''>Not specified</option>
            {brands_offered.value.map(({ medication_id, name, detail }) => (
              <option key={medication_id} value={medication_id} selected={brand_id.value === medication_id}>{`${name} (${detail})`}</option>
            ))}
          </Select>
        )}
        {!details.value.brand && (
          <MedicationDetail
            id='medication-modal-strength'
            label='Strength'
            choices={strengths.map(asStrengthChoice)}
            groups={strength_groups.map((group) => ({ label: group.label, choices: group.strengths.map(asStrengthChoice) }))}
            chosen={strength.value}
            onChoose={(value) => {
              strength_was_chosen.value = true
              strength.value = value
            }}
          />
        )}

        <Select
          id='medication-modal-taken-for'
          name={null}
          label='Taken for'
          // The first schedule's frequency is beside which dose of the pack it is instead
          className={cls(pack.value && 'col-span-full')}
          disabled={!conditions.value.length}
          onChange={(event) => taken_for.value = event.currentTarget.value}
        >
          <option value=''>{conditions.value.length ? 'Select condition' : 'No conditions recorded above'}</option>
          {conditions.value.map((condition) => (
            <option key={condition.name} value={condition.name} selected={taken_for.value === condition.name}>{condition.label}</option>
          ))}
        </Select>
        <ScheduleFields
          schedule_entries={schedule_entries}
          pack_doses={pack_doses.value}
          dosage_units={dosage_units.value}
          doses={in_full.value.doses}
          container={container.value}
        />
      </FormGrid>
      <AddSchedule schedule_entries={schedule_entries} pack_doses={pack_doses.value} />

      <TextArea name={null} label='Notes' signal={notes} rows={2} />
    </StandardModalForm>
  )
}

// Asks for the details of a medication while open, closing once they are entered or it is cancelled
export function MedicationModal({ open, to_enter, patient_conditions, onEntered }: {
  open: Signal<boolean>
  // Kept while the modal animates closed, so its contents don't vanish first
  to_enter: Signal<MedicationToEnter | null>
  patient_conditions: PatientConditions
  onEntered(medication: EnteredMedication): void
}) {
  return (
    <StandardModal
      open={open.value}
      afterLeave={() => {
        if (!open.value) to_enter.value = null
      }}
    >
      {to_enter.value && (
        <MedicationModalContents
          key={to_enter.value.key}
          product={to_enter.value.product}
          before={to_enter.value.before}
          patient_conditions={patient_conditions}
          onEntered={(medication) => {
            onEntered(medication)
            open.value = false
          }}
          onCancel={() => open.value = false}
        />
      )}
    </StandardModal>
  )
}
