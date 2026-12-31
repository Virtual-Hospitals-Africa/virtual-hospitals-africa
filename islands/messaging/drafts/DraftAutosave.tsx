import { useEffect, useRef } from 'preact/hooks'
import { useSignal } from '@preact/signals'

const CHECK_EVERY_MS = 1000

// What a draft keeps of its form, leaving out whatever is typed in its searches
const isKept = ([name]: [string, unknown]) => ['body', 'patient_id', 'priority'].includes(name) || name.startsWith('targets.')

function keptValues(form: HTMLFormElement): [string, string][] {
  return [...new FormData(form)].filter(isKept).map(([name, value]) => [name, String(value)])
}

// Choosing a priority alone doesn't make a draft worth keeping
function hasContent(values: [string, string][]): boolean {
  return values.some(([name, value]) => name === 'body' ? /"type":"(text|mention)"/.test(value) : name !== 'priority' && !!value && value !== '[]')
}

/**
 * Saves the draft it's rendered in as it's written, and when leaving the page. The form's values are compared
 * rather than its events listened to, as the editor and the searches set hidden inputs, which fire none.
 */
export function DraftAutosave({ already_saved }: { already_saved: boolean }) {
  const status_ref = useRef<HTMLSpanElement>(null)
  const status = useSignal<'saved' | 'failed' | null>(null)

  useEffect(() => {
    const form = status_ref.current!.closest('form')!
    let exists = already_saved
    // The form as last saved, or as it was before the first change
    let last: string | null = null
    let saving: Promise<void> | null = null
    // Since a button submitted the form, until the page is replaced or, if refused, for a moment after
    let submitting = false
    let checks_since_answered = 0

    function begin() {
      last ??= JSON.stringify(keptValues(form))
    }

    function save(leaving = false) {
      if (last === null || (saving && !leaving) || submitting || !form.isConnected) return
      const values = keptValues(form)
      const current = JSON.stringify(values)
      if (current === last || (!exists && !hasContent(values))) return
      const before = last
      last = current
      const body = new FormData()
      for (const [name, value] of values) body.set(name, value)
      body.set('action', 'autosave')
      saving = fetch(location.pathname, { method: 'POST', body, keepalive: leaving })
        // Anything else isn't a save, such as the login page of an expired session
        .then(({ status }) => status === 204, () => false)
        .then((ok) => {
          saving = null
          status.value = ok ? 'saved' : 'failed'
          if (ok) exists = true
          else last = before
        })
    }

    function onSubmit(event: SubmitEvent) {
      // A save still on its way could arrive after the message is sent, and bring back its draft
      if (saving) {
        event.preventDefault()
        event.stopPropagation()
        saving.then(() => form.requestSubmit(event.submitter))
        return
      }
      submitting = true
      checks_since_answered = 0
    }

    // The page a link leads to may list this draft, so what was just written is saved before going there
    async function onClick(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]')
      const opens_elsewhere = event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      if (!link || link.target || opens_elsewhere || !form.isConnected) return
      const earlier = saving
      if (!earlier) save()
      if (!saving) return
      event.preventDefault()
      await saving
      // Written since the save that was already on its way
      if (earlier) save()
      await saving
      location.assign(link.href)
    }

    const interval = setInterval(() => {
      // Submitting the form replaces the page without unloading it
      if (!form.isConnected) return stop()
      if (submitting) {
        // general.js disables the form's first button until the server answers
        const answered = !form.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled
        if (answered && ++checks_since_answered > 1) submitting = false
        return
      }
      save()
    }, CHECK_EVERY_MS)
    const onLeave = () => save(true)

    function stop() {
      clearInterval(interval)
      removeEventListener('pagehide', onLeave)
      document.removeEventListener('click', onClick, true)
    }

    const starts = ['focusin', 'pointerdown', 'dragenter']
    starts.forEach((type) => form.addEventListener(type, begin, true))
    form.addEventListener('submit', onSubmit)
    addEventListener('pagehide', onLeave)
    document.addEventListener('click', onClick, true)
    return () => {
      stop()
      starts.forEach((type) => form.removeEventListener(type, begin, true))
      form.removeEventListener('submit', onSubmit)
    }
  }, [])

  return (
    <span ref={status_ref} id='draft-autosave-status' role='status' className='mr-auto self-center text-sm text-gray-500'>
      {status.value === 'saved' && 'Saved to drafts'}
      {status.value === 'failed' && <span className='text-red-600'>Not saved. Trying again…</span>}
    </span>
  )
}
