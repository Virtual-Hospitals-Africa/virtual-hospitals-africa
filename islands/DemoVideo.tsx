import { useEffect } from 'preact/hooks'
import { effect, useSignal } from '@preact/signals'
import { assert } from 'std/assert/assert.ts'
import { StandardModal } from './StandardModal.tsx'

const video_id = 'nrEloCfycjk'
const video_quality = 'hd1440'

// deno-lint-ignore no-explicit-any
function getYT(win: any) {
  if ('YT' in win) return win.YT
}

export default function DemoVideo() {
  const youtube_script_loaded = useSignal(false)
  const youtube_demo_iframe_on_page = useSignal(false)
  const autoplay = useSignal(false)
  // deno-lint-ignore no-explicit-any
  const player = useSignal<any>(null)
  const open = useSignal(false)

  function onYouTubePlayerAPIReady() {
    assert('YT' in globalThis, 'YouTube API not loaded')
    const el = document.getElementById('youtube_demo_iframe')
    assert(el)
    const YT = getYT(globalThis)!
    return new YT.Player('youtube_demo_iframe', {
      height: '390',
      width: '640',
      video_id,
      playerVars: {
        playsinline: 1,
      },
    })
  }

  useEffect(() => {
    // Weirdly, even if YT is loaded, the YT.Player might not be yet
    function checkIfPlayerPresent() {
      if (getYT(globalThis).Player) {
        youtube_script_loaded.value = true
      } else {
        requestAnimationFrame(checkIfPlayerPresent)
      }
    }

    const hash = globalThis.location.hash
    if (hash === '#demo') {
      open.value = true
    }
    self.addEventListener('hashchange', () => {
      open.value = globalThis.location.hash === '#demo'
      autoplay.value = true
    })

    if (getYT(globalThis)) return checkIfPlayerPresent()

    self.addEventListener('load', (event) => {
      if (
        event.target === document
      ) {
        return youtube_script_loaded.value = true
      }
      if (
        event.target instanceof HTMLScriptElement &&
        event.target.src === 'https://youtube.com/iframe_api'
      ) {
        checkIfPlayerPresent()
      }
    })
  }, [])

  // Sets youtube_demo_iframe_on_page when the youtube demo iframe is added to the page
  effect(() => {
    if (!youtube_script_loaded.value) return
    if (document.getElementById('youtube_demo_iframe')) {
      youtube_demo_iframe_on_page.value = true
      return
    }

    const observer = new MutationObserver(
      function handleInsertion(mutationsList, observer) {
        for (const mutation of mutationsList) {
          if (mutation.type === 'childList') {
            mutation.addedNodes.forEach((node) => {
              if (
                node instanceof HTMLElement &&
                node.querySelector('#youtube_demo_iframe')
              ) {
                youtube_demo_iframe_on_page.value = true
                observer.disconnect()
              }
            })
          }
        }
      },
    )

    observer.observe(document.body, { childList: true, subtree: true })
  })

  effect(() => {
    if (
      youtube_demo_iframe_on_page.value && youtube_script_loaded.value &&
      !player.value
    ) {
      player.value = onYouTubePlayerAPIReady()
    }
  })

  effect(() => {
    function checkIfCanPlayThenPlay() {
      if (player.value.playVideo) {
        player.value.playVideo(video_id, 0, video_quality)
      } else {
        requestAnimationFrame(checkIfCanPlayThenPlay)
      }
    }

    if (open.value && player.value && autoplay.value) {
      checkIfCanPlayThenPlay()
    }
  })

  effect(() => {
    if (!open.value) {
      youtube_demo_iframe_on_page.value = false
      player.value = null
    }
  })

  return (
    <StandardModal open={open.value} onClose={() => globalThis.location.hash = ''}>
      {/* The player takes the place of the div within */}
      <div className='px-4 pb-4 pt-14 [&_iframe]:aspect-video [&_iframe]:h-auto [&_iframe]:w-full'>
        <div id='youtube_demo_iframe' />
      </div>
    </StandardModal>
  )
}
