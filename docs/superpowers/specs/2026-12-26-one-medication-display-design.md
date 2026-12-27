# One way to show a medication, with the brand carried in full

## Intent

A medication should look the same wherever it is listed: just added on the brief history page,
already on record there, or in the patient drawer. Everything needed to show it is in hand when it
is rendered, so showing a medication never fetches.

Today a medication just added is a pill that re-fetches what the modal already knew and words it its
own way ("25mg amoxicillin" for a 25 mg/mL suspension). The drawer has its own, better wording.

Along the way, a brand is used for everything we know of it. Today only its trade name is read back:

- 1,608 South African brands state a strength but were not matched to a SNOMED clinical drug. The
  modal does not ask for their strength, and does not always record it either, so it is lost.
- 298 unmatched brands are of a product with a single clinical drug in SNOMED, and are recorded as
  that drug though it may be wrong: nalbuphine 20 mg/mL as 10 mg/mL, ANDOLEX lozenges as a spray.

## Goals, non-goals, anti-goals

- Goal: one component and one function decide how a medication reads in a list.
- Goal: `MedicinalProductBrand` is carried whole, from the search, through the modal, to the
  medication read back, and its form and strengths are used.
- Goal: the modal and the insert share one function for dropping what is implied.
- Non-goal: fixing brands the seed read wrongly (NECTRAM 1 g registered as 1 mg). That is being
  looked into separately. Because a brand's details are read, not copied, fixes reach old records.
- Non-goal: logs and "This visit", which keep their one-line wording built from the record alone.
- Non-goal: correcting records already made. There are no live users.
- Anti-goal: dropping anything on insert that reading cannot put back.

## Approaches

**Building what is shown**

1. **From options and the brand, on both sides (picked).** The browser has these and has no record.
2. From SNOMED's attributes on the server and options in the browser. Rejected: two builders that
   must agree. This reverses the 2026-12-20 history medications design, which left options to the form.
3. Ask the server on Add. Rejected: showing a medication would wait on a request again.

**Where the implied is dropped**

1. **On the server, at insert (picked).** The modal submits everything entered.
2. In the modal too. Not needed: display depends on narrowing, not on dropping.

**Medications just added**

1. **Rows below the search, like those on record (picked by Will).**
2. A compact pill in the search box. Rejected: a second layout.

## Design

### The data

- `MedicinalProductBrand` gains `form`, `strengths`, `per` and `dosage_units`, as structured values
  beside the `detail` text. Every brand has a strength for each ingredient (Will, 2026-12-26: "only
  write out ones with strength"), so `strength_stated` is gone. Until the reseed, brands lacking one
  are left out where brands are read.
- `MedicinalProductOption` gains `manufactured_dose_form` ("Conventional release oral suspension").
  Its `routes` are every site the dose form is for: usually one, but both Ocular and Otic for ear and
  eye drops, where the health worker is asked which. Nine clinical drugs have several.
- `MedicinalProductDetails` is `{ options, brand }`: what is needed to narrow, drop or show. Search
  results carry it, and the server looks it up for a recorded medication.
- A search result for a matched brand carries only that brand's clinical drug. Carrying every option
  of the product makes the first page for "panado" 395 KB.

### Narrowing, dropping, showing

A brand is *matched* when it is known to be a clinical drug, which is then its only option. For a few
(43, ZINERYT say) that is a clinical drug of another product, so the brands to choose from come with
the clinical drugs they are.

| | No brand | Matched brand | Unmatched brand |
|---|---|---|---|
| Concept recorded | The most specific that what was entered pins down | Its clinical drug | The medicinal product, never narrower |
| Form | What the remaining drugs agree on, else as entered | From its clinical drug | The form it is registered in |
| Strengths | As above | From its clinical drug | Those registered |
| Route | As above | From its clinical drug | As entered, never implied |
| Dosage units | Those of the remaining drugs | Those of its clinical drug | From its strengths, else any the product is dosed in |

- `narrowed` picks the concept. The modal calls it on Add. The server records the concept it is given.
- `withoutImplied` drops what the concept or brand implies. The insert calls it.
- `medicationInFull` gives what is shown. The modal calls it on Add, and the server on reading.
- **Invariant:** a medication reads the same before and after `withoutImplied`.

Registered routes are not used: they are guessed from the form, and most tablets list oral, rectal
and vaginal.

The insert still refuses a form, route, strength or dosage units the medication does not come in. It
now also refuses a brand whose clinical drug or medicinal product is not the concept recorded.

### What is shown

The three lines stay as they are: title with brand, detail, schedule. Compared across all of SNOMED:

- Clinical drugs: 8,350 of 8,351 read the same. The other lists two ciprofloxacin salts the other way round.
- Less specific medications name their form in full when it is known: "8 mg conventional release oral
  tablet", not "8 mg tablet".
- A few titles take SNOMED's preferred name: "Wasp venom", not "Vespidae venom".
- 609 medicinal product forms have no clinical drugs. Their route comes from their name ("in
  parenteral dose form"), so they keep their icon.

### The page

```
Medications
[ Search medications...                              ]

 (tablet) Amoxicillin + clavulanic acid (Augmentin)  x   <- just added
          Amoxicillin 500 mg + clavulanic acid 125 mg conventional release oral tablet
          1 tablet 2 times daily
 (bottle) Amoxicillin                                    <- on record, opens its popover
          25 mg/mL conventional release oral suspension
```

- Picking a result opens the modal and empties the search box.
- For an unmatched brand the modal shows its form and leaves the route to be chosen.
- The record popover's title is the medication's title and detail, as in the row.

## Left to the builder

- Exact Tailwind classes, matching the existing row.
- How the shared functions are factored internally.
