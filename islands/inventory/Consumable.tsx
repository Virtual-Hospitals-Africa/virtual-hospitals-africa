import { JSX } from 'preact'
import SectionHeader from '../../components/library/typography/SectionHeader.tsx'
import Form from '../../components/library/Form.tsx'
import FormRow from '../../components/library/FormRow.tsx'
import { Button } from '../../components/library/Button.tsx'

import AsyncSearch from '../AsyncSearch.tsx'
import { RenderedConsumable } from '../../types.ts'
import { DateInput } from '../form/inputs/date.tsx'
import { NumberInput } from '../form/inputs/number.tsx'

export default function OrganizationConsumableForm(
  { today, consumable }: {
    today: string
    consumable: RenderedConsumable | null
  },
): JSX.Element {
  return (
    <div>
      <SectionHeader className='my-5 text-[20px]'>
        Add Consumable
      </SectionHeader>
      <div>
        <Form method='post'>
          <div className='flex flex-col w-full gap-2'>
            <FormRow className='max-md:flex-col max-md:gap-2'>
              <AsyncSearch
                search_route='/app/consumables'
                name='consumable'
                label='Consumable'
                required
                addable
                value={consumable}
              />
              <AsyncSearch
                search_route='/app/procurers'
                name='procured_from'
                label='Procured From'
                required
                addable
              />
            </FormRow>
            <FormRow className='max-md:flex-col max-md:gap-2'>
              <NumberInput
                name='quantity'
                label='Quantity'
                min={1}
                required
              />
              <DateInput name='expiry_date' min={today} />
            </FormRow>
            <FormRow>
              <Button type='submit'>
                Submit
              </Button>
            </FormRow>
          </div>
        </Form>
      </div>
    </div>
  )
}
