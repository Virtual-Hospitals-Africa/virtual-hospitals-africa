import JustLogoLayout from './JustLogoLayout.tsx'
import { Button } from './Button.tsx'

import FormRow from './FormRow.tsx'
import Form from './Form.tsx'
import { ComponentChild } from 'preact'
import { HiddenInput } from './HiddenInput.tsx'
import last from '../../util/last.ts'
import PageHeader from './typography/PageHeader.tsx'
import { TextInput } from '../../islands/form/inputs/text.tsx'
import { TextArea } from '../../islands/form/inputs/textarea.tsx'

type ContactPageProps = {
  url: URL
  title: string
  message: ComponentChild
}

export default function ContactPage(
  props: ContactPageProps,
) {
  const entrypoint = last(props.url.toString().split('/'))!

  return (
    <JustLogoLayout
      url={props.url}
      title={`${props.title} | Virtual Hospitals Africa`}
    >
      <div class='min-w-0 overflow-hidden bg-white py-32'>
        <div class='mx-auto min-w-0 max-w-7xl px-6 lg:flex lg:px-8'>
          <div class='flex w-full min-w-0 flex-col gap-6 lg:flex-row'>
            <div class='w-full min-w-0 lg:w-auto'>
              <PageHeader className='h1'>{props.title}</PageHeader>
              <div class='min-w-0 lg:col-end-1 lg:w-full lg:max-w-lg lg:pb-8'>
                {props.message}
                <Form
                  method='POST'
                  action='/interest'
                  className='mt-4 w-full min-w-0'
                >
                  <HiddenInput name='entrypoint' value={entrypoint} />

                  <FormRow className='w-full'>
                    <TextInput name='name' required />
                  </FormRow>
                  <FormRow className='w-full'>
                    <TextInput name='email' type='email' required />
                  </FormRow>
                  <FormRow className='w-full'>
                    <TextArea name='message' rows={3} />
                  </FormRow>
                  <FormRow className='container w-full mt-2'>
                    <Button type='submit'>
                      Submit
                    </Button>
                  </FormRow>
                </Form>
              </div>
            </div>
            <div class='hidden lg:contents'>
              <div class='w-0 flex-auto lg:ml-auto lg:w-auto lg:flex-none lg:self-start'>
                <img
                  src='https://live.staticflickr.com/8877/29095571713_eb20065354_b.jpg'
                  alt=''
                  className='aspect-7/5 w-148 max-w-none rounded-2xl bg-gray-50 object-cover'
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </JustLogoLayout>
  )
}
