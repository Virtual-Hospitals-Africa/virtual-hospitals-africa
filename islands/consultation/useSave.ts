import { useSignal } from '@preact/signals'
import { showAlertMessage } from '../alert/AlertListener.tsx'

// Posts what was entered in a modal, then loads the page responded with or, failing that, the one listing it
export function useSave({ then_visit, onFailure }: { then_visit: string; onFailure(): void }) {
  const saving = useSignal(false)

  return function save(route: string, body: Record<string, unknown>) {
    if (saving.value) return
    saving.value = true
    fetch(route, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`${route} responded ${response.status}: ${await response.text()}`)
        location.assign(response.redirected ? response.url : then_visit)
      })
      .catch((error) => {
        console.error(error)
        saving.value = false
        onFailure()
        showAlertMessage({ message: 'Could not save, please try again', level: 'error' })
      })
  }
}
