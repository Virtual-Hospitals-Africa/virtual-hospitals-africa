# Editing and removing medications recorded this encounter

Approved by Will, 2026-12-26.

## Intent

Once brief history is submitted, a medication entered wrongly can't be corrected: adding it again
leaves both on record. A nurse should be able to correct or remove any medication from the current
encounter, whether or not the page has been submitted since it was entered.

## Goals, non-goals, anti-goals

- Goal: one list of medications on the page, with Edit and Remove on those from this encounter.
- Goal: Edit opens the same modal, filled in with everything that was entered.
- Non-goal: medications from earlier encounters. "Stopped taking it" and "dose changed" are new facts,
  not corrections, and will need their own records. They stay read-only.
- Non-goal: editing from the patient drawer.
- Anti-goal: an edit quietly losing something entered before (a brand, the condition it is taken for).
- Anti-goal: a page left open undoing what another nurse has recorded since.

## Approaches

1. **Submit only what changed, with the page (picked).** Like the condition answers. Leaving without
   submitting changes nothing.
2. Submit the whole list and have the server compare. Rejected: a stale page would remove medications
   added since.
3. Call `mark_as_error` on each click. Rejected: it saves at once, unlike the rest of the page, and
   an abandoned edit would lose the medication.

## Design

- `existing_medications` seeds one list, which new medications join at the top. An edited one keeps its place.
- `taking_medications` entries gain an optional `replaces_record_id`. `removed_medication_ids` lists those removed.
- Both kinds of id are entered in error by the `enterInError` call the page already makes. Each must be
  a still-valid medication of this patient from this encounter, else 409 and nothing is saved.
- Saving an edit that changed nothing submits nothing.
- A recorded medication is kept as its most specific concept, so Edit fetches the medicinal product it
  is of, with all it comes in, and its brand. 228 clinical drugs are of several products (aminophylline
  is also of theophylline). The one covering the fewest clinical drugs is used.
- With a brand, only what the brand leaves open is filled in, so that every other brand is still offered.
- The condition it is taken for is still offered when the page doesn't otherwise list it, unless it has
  since been answered No.
- A schedule's end is worked out from its start and duration.

```
 (tablet) Metformin                      [edit] [x]   <- this encounter
          1 tablet 2 times daily
 (tablet) Amlodipine                                  <- an earlier one
```

## Left to the builder

- Icons and Tailwind classes, matching the existing remove button.
