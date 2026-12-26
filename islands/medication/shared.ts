import { Signal, useSignal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import type { MedicinalProductOption } from '../../types.ts'
import type { Lang } from '../../shared/s_expression_schemas.ts'

const options_route = '/app/snomed/medicinal-product-options'

// A medication picked in the search, whose details the modal asks for
export type PickedMedication = {
  // The active ingredients, and the brand they are sold as when a brand was picked
  name: string
  // The form of the brand picked, and its strength when strength_stated
  description: string | null
  strength_stated: boolean
  medicinal_product_name: string
  medication_id: string | null
}

// A picked medication with its details entered
export type EnteredMedication = {
  taking: Lang['taking_medication']
  // The record of the condition it is taken for, when that was on record before
  taken_for_record_id: string | null
  // The medicinal product picked, whose options describe the medication in full
  medicinal_product_name: string
}

/*
  The forms, strengths and routes a medicinal product comes in, or the brand of it picked comes
  in, fetched once per product and brand for as long as the page lives. Both the modal (to know
  what to ask) and the pill (to describe what the product implies) want them.
*/
const options_by_product = new Map<string, Promise<MedicinalProductOption[] | null>>()

function fetchOptions(medicinal_product_name: string, medication_id: string | null): Promise<MedicinalProductOption[] | null> {
  const key = `${medicinal_product_name}:${medication_id}`
  const cached = options_by_product.get(key)
  if (cached) return cached
  const params = new URLSearchParams({ name: medicinal_product_name, ...(medication_id && { medication_id }) })
  const fetching = fetch(`${options_route}?${params}`, {
    headers: { accept: 'application/json' },
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`${options_route} responded ${response.status}: ${await response.text()}`)
      const { options } = await response.json()
      return options
    })
    .catch((error) => {
      // Without options nothing is implied and nothing is asked beyond when it is taken, so the
      // medication can still be recorded, as the medicinal product. Don't cache the failure.
      console.error(error)
      options_by_product.delete(key)
      return null
    })
  options_by_product.set(key, fetching)
  return fetching
}

export function useOptions(medicinal_product_name: string, medication_id: string | null): Signal<MedicinalProductOption[] | null> {
  const options = useSignal<MedicinalProductOption[] | null>(null)
  useEffect(() => {
    let current = true
    options.value = null
    fetchOptions(medicinal_product_name, medication_id).then((fetched) => {
      if (current) options.value = fetched
    })
    return () => {
      current = false
    }
  }, [medicinal_product_name, medication_id])
  return options
}
