/*
  The floating panels that sit in the column just left of the patient drawer:
  the priority escalation panel (islands/PriorityEscalation/PriorityEscalationPanel.tsx),
  the warning signs "still present?" panel (islands/WarningSigns/StillPresentPanel.tsx)
  and the warning signs follow-ups panel (islands/WarningSigns/FollowUpsPanel.tsx).

  They are rendered by two separate islands that know nothing of each other, so
  rather than each guessing at the other's position they portal into one host
  element rendered by HealthWorkerContentsWithSidebarAndDrawer, which owns the
  geometry. Whichever panels are open then stack in that column, sharing its
  width and its edges.

  Stacking is by `order`, not by DOM insertion, because which island hydrates
  first is not something we control.

  Below md the desktop column is only a sliver, so the host itself becomes the
  dialog frame (16px from the sides, clear of the safe area). The panels stay
  in that frame and stack. static/styles.css caps the escalation panel when
  follow-ups is open too, and lets follow-ups fill whatever remains.
*/
export const SIDE_PANEL_HOST_ID = 'drawer-side-panels'

/*
  A fixed column running from just below the header to just above the Next
  button, flush to the left edge of the drawer (w-60 xl:w-84, so right-64
  xl:right-88 leaves a 1rem gutter). pointer-events-none because the column
  spans most of the viewport and would otherwise swallow clicks on the form
  behind it; each panel turns pointer events back on for itself.

  The max-md overrides replace that column with the mobile dialog frame.
*/
export const SIDE_PANEL_HOST_CLASS =
  'fixed top-20 bottom-20 right-64 xl:right-88 z-40 w-[30rem] xl:w-[44rem] max-w-[calc(100vw-20rem)] flex flex-col items-stretch justify-start gap-3 pointer-events-none max-md:left-4! max-md:right-4! max-md:top-[max(1.5rem,env(safe-area-inset-top))]! max-md:bottom-[max(1.5rem,env(safe-area-inset-bottom))]! max-md:z-50 max-md:w-auto! max-md:max-w-none! max-md:gap-2 max-md:overflow-hidden'

/*
  One dimming layer for whichever panels are open. Each open panel renders one,
  and static/styles.css hides every backdrop after the first so two panels do
  not stack two masks or fight over pointer events.
*/
export const SIDE_PANEL_BACKDROP_CLASS = 'side-panel-backdrop pointer-events-auto fixed inset-0 z-0 bg-gray-500/75 md:hidden'

/*
  min-h-0 lets a panel shrink below its content height, which is what allows
  its own internal overflow-y-auto body to actually scroll rather than push
  past the column's bottom edge. Priority escalation additionally sets
  shrink-0 (see PriorityEscalationPanel) so it always keeps its full content
  height; follow ups is the one left free to shrink and scroll when both
  panels together don't fit the column.
*/
export const SIDE_PANEL_CLASS = 'pointer-events-auto flex flex-col min-h-0 rounded-2xl bg-white shadow-xl border border-gray-200'

export const SIDE_PANEL_ORDER = {
  priority_escalation: 'order-1',
  still_present: 'order-2',
  follow_ups: 'order-3',
}

export function sidePanelHost(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.getElementById(SIDE_PANEL_HOST_ID)
}
