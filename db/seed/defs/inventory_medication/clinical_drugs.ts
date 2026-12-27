import { TrxOrDb } from '../../../../types.ts'
import { asText } from '../../../helpers.ts'
import {
  HAS_BASIC_DOSE_FORM,
  HAS_BASIS_OF_STRENGTH_SUBSTANCE,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT,
  HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT,
  HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE,
  HAS_MANUFACTURED_DOSE_FORM,
  HAS_PRECISE_ACTIVE_INGREDIENT,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT,
  HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE,
  HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT,
  HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE,
  IS_MODIFICATION_OF,
} from '../../../../shared/snomed_concepts.ts'
import { withoutWater } from './ingredient_names.ts'
import { MedicationIngredientInSnomedTerms, ParsedDoseWhoseIngredientsAreSnomedConcepts, ParsedMedicationWhoseIngredientsAreSnomedConcepts } from './shared.ts'

/*
  Which SNOMED clinical drugs ("Product containing precisely amoxicillin 25 milligram/1 milliliter
  conventional release oral suspension") a registered medication is.

  A medication is registered with its ingredients' strengths per dose ("125 MG per 5 ML"), while
  SNOMED states strength per one milliliter, gram or unit of presentation ("25 milligram / 1 milliliter"),
  of the substance the strength is of ("amoxicillin", where the label says "amoxicillin trihydrate").
  So strengths are compared once both are brought to the same basis, and ingredients through the
  substances they are modifications of. The regulator's form ("TABLET, COATED") must agree with
  the clinical drug's basic dose form. What is still undecided is settled by the salt as labelled,
  release keywords in the trade name, and otherwise the conventional product.
*/

// What one side of a strength is measured in, after converting to milligrams, milliliters or units
type Kind = 'mass' | 'unit' | 'volume' | 'radioactivity' | 'presentation' | 'other'

type Strength = {
  numerator_kind: Kind
  denominator_kind: Kind
  // The numerator per one of the denominator, in milligrams, milliliters or units
  ratio: number
}

type StrengthInSnomedTerms = NonNullable<MedicationIngredientInSnomedTerms['strength']>

type IndexedIngredient = {
  precise_ingredient_id: string
  basis_of_strength_substance_id: string
  // The substances this ingredient could be labelled as, or be a modification of
  base_substance_ids: Set<string>
  strengths: (Strength & StrengthInSnomedTerms)[]
}

type IndexedClinicalDrug = {
  id: string
  name: string
  basic_dose_form: string | null
  ingredients: IndexedIngredient[]
}

export type ClinicalDrugIndex = {
  clinical_drugs: IndexedClinicalDrug[]
  clinical_drugs_by_base_substance: Map<string, Set<IndexedClinicalDrug>>
  // The strengths clinical drugs come in of each substance
  strengths_by_basis: Map<string, Strength[]>
  // The substances each substance is a modification of ("amoxicillin trihydrate" → "amoxicillin")
  modifications: Map<string, string[]>
  // The names of those that are a modification of another
  modification_names: Map<string, string>
  // The SNOMED units strengths are stated in, by name ("milligram", "Tablet")
  unit_ids: Map<string, string>
}

export type ClinicalDrugMatch = {
  // The clinical drugs it could be: one when known precisely
  clinical_drug_ids: string[]
  // Why it is not known precisely, when it is not
  unmatched_because: string | null
  // Those of each dose, in the order of the medication's doses
  ingredients_of_doses: MedicationIngredientInSnomedTerms[][]
}

const MEASURE_MULTIPLIERS: Record<string, { kind: Kind; multiplier: number }> = {
  'milligram': { kind: 'mass', multiplier: 1 },
  'gram': { kind: 'mass', multiplier: 1000 },
  'microgram': { kind: 'mass', multiplier: 0.001 },
  'nanogram': { kind: 'mass', multiplier: 0.000001 },
  'international unit': { kind: 'unit', multiplier: 1 },
  'unit': { kind: 'unit', multiplier: 1 },
  'million unit': { kind: 'unit', multiplier: 1000000 },
  'megainternational unit': { kind: 'unit', multiplier: 1000000 },
  'milliliter': { kind: 'volume', multiplier: 1 },
  'microliter': { kind: 'volume', multiplier: 0.001 },
  'kilobecquerel': { kind: 'radioactivity', multiplier: 0.001 },
  'megabecquerel': { kind: 'radioactivity', multiplier: 1 },
  'gigabecquerel': { kind: 'radioactivity', multiplier: 1000 },
}

const NOT_AMOUNTS = new Set(['hour', 'millicurie', 'kallikrein inactivator unit'])

// A SNOMED unit's amount in milligrams, milliliters or units. Any other unit is a unit of presentation ("Tablet").
function snomedAmount(unit_name: string, value: number): { kind: Kind; value: number } {
  const lower = unit_name.toLowerCase()
  const measure = MEASURE_MULTIPLIERS[lower]
  if (measure) return { kind: measure.kind, value: value * measure.multiplier }
  return { kind: NOT_AMOUNTS.has(lower) ? 'other' : 'presentation', value }
}

// The regulator's units, as the SNOMED unit they are. SNOMED has none for antigen units, KU, FFU or CCID.
const REGULATOR_UNITS: Record<string, string> = {
  'MG': 'milligram',
  'G': 'gram',
  'GRAM': 'gram',
  'MCG': 'microgram',
  'UG': 'microgram',
  'NG': 'nanogram',
  'IU': 'international unit',
  'MIU': 'Megainternational unit',
  'MILLION IU': 'Megainternational unit',
  'U': 'Unit',
  'UNIT': 'Unit',
  'UNITS': 'Unit',
  'MU': 'Million unit',
  'MEGAUNITS': 'Million unit',
  'KIU': 'Kallikrein inactivator unit',
  'MBQ': 'Megabecquerel',
  'ML': 'Milliliter',
}

// The unit of presentation a dose is counted in, the first of these that its dose units or form is
const PRESENTATION_UNITS: [RegExp, string][] = [
  [/TABLET|CAPLET/, 'Tablet'],
  [/CAPSULE/, 'Capsule'],
  [/SUPPOSITORY|OVULE/, 'Suppository'],
  [/PESSARY/, 'Pessary'],
  [/LOZENGE|TROCHE/, 'Lozenge'],
  [/VIAL/, 'Vial'],
  [/AMPOULE/, 'Ampule'],
  [/SYRINGE/, 'Syringe'],
  [/CARTRIDGE/, 'Cartridge'],
  [/\bPEN\b/, 'Pen'],
  [/PATCH|TRANSDERMAL/, 'Patch'],
  [/PLASTER/, 'Plaster'],
  [/SACHET|SATCHET/, 'Sachet'],
  [/IMPLANT/, 'Implant'],
  [/ACTUATION|INHALATION|PUFF|METERED|DELIVERED DOSE/, 'Actuation'],
  [/BLISTER(?! PACK)/, 'Blister'],
  [/VAGINAL RING/, 'Vaginal delivery system'],
  [/SYSTEM/, 'System'],
  [/\bGUM\b/, 'Chewing gum'],
  [/\bFILM\b(?![ -]COATED)/, 'Film'],
  [/TAMPON/, 'Tampon'],
  [/SPONGE/, 'Sponge'],
  [/DRESSING/, 'Dressing'],
  [/\bSTICK\b/, 'Stick'],
  [/\bSTRIP\b/, 'Strip'],
  [/\bPOUCH$/, 'Pouch'],
  [/\bBAG\b/, 'Bag'],
  [/\bBOTTLE\b/, 'Bottle'],
  [/\bCONTAINER\b/, 'Container'],
]

function regulatorNumber(value: string): number {
  return parseFloat(value.replace(',', '.'))
}

function significant(value: number): number {
  return Number(value.toPrecision(6))
}

const close = (a: number, b: number) => Math.abs(a - b) <= 0.01 * Math.max(Math.abs(a), Math.abs(b))

function sameStrength(a: Strength, b: Strength) {
  return a.numerator_kind === b.numerator_kind && a.denominator_kind === b.denominator_kind && close(a.ratio, b.ratio)
}

// The SNOMED basic dose forms a regulator's form could be. Never a lyophilisate, all of which are to be put on the tongue.
function basicDoseFormsFor(form: string): Set<string> | null {
  const f = form.toUpperCase()
  const forms = (...names: string[]) => new Set(names)
  if (/EFFERVESCENT/.test(f) && /TABLET/.test(f)) return forms('Effervescent tablet', 'Tablet')
  if (/VAGINAL TABLET/.test(f)) return forms('Pessary', 'Tablet', 'Insert')
  if (/PESSARY|VAGINAL SUPPOSITORY/.test(f)) return forms('Pessary', 'Insert')
  if (/TABLET|CAPLET/.test(f)) return forms('Tablet', 'Coated tablet', 'Film-coated tablet', 'Effervescent tablet')
  if (/CAPSULE FOR INHALATION/.test(f)) return forms('Capsule', 'Hard capsule', 'Powder')
  if (/CAPSULE/.test(f)) return forms('Capsule', 'Hard capsule', 'Soft capsule', 'Coated capsule')
  if (/GRANULE|SUSPENSION/.test(f)) {
    return forms('Suspension', 'Granules', 'Coated granules', 'Effervescent granules', 'Powder', 'Pressurized suspension')
  }
  if (/POWDER|SACHET|SATCHET/.test(f)) return forms('Powder', 'Granules', 'Effervescent powder', 'Effervescent granules')
  if (/CREAM/.test(f)) return forms('Cream')
  if (/OINTMENT/.test(f)) return forms('Ointment')
  if (/GEL|JELLY/.test(f)) return forms('Gel')
  if (/LOTION|LINIMENT/.test(f)) return forms('Lotion', 'Emulsion', 'Solution')
  if (/SUPPOSITORY/.test(f)) return forms('Suppository')
  if (/PATCH|TRANSDERMAL|PLASTER/.test(f)) return forms('Patch', 'System')
  if (/INHAL|AEROSOL|METERED|SPRAY|ACTUATION|PUFF|RESPULE|DELIVERED DOSE/.test(f)) {
    return forms('Pressurized suspension', 'Pressurized solution', 'Powder', 'Solution', 'Suspension')
  }
  if (/LOZENGE|TROCHE/.test(f)) return forms('Lozenge', 'Compressed lozenge', 'Pastille')
  if (/IMPLANT/.test(f)) return forms('Implant')
  if (/FOAM/.test(f)) return forms('Foam', 'Pressurized emulsion')
  if (/GUM/.test(f)) return forms('Gum')
  if (/EMULSION/.test(f)) return forms('Emulsion')
  if (/RING/.test(f)) return forms('Ring')
  if (/SYSTEM|IUD/.test(f)) return forms('System', 'Insert')
  if (/SOLUTION|LIQUID|SYRUP|ELIXIR|LINCTUS|MIXTURE|DROPS|INJECT|INFUSION|AMPOULE|VIAL|CONCENTRATE|^ML|SYRINGE|CARTRIDGE|ENEMA|DEPOT/.test(f)) {
    return forms('Solution', 'Suspension', 'Emulsion', 'Syrup', 'Elixir', 'Powder', 'Pressurized solution')
  }
  return null
}

// Keywords in a trade name or form, and the clinical drugs they pick out among ones otherwise alike
const RELEASE_KEYWORDS: [RegExp, RegExp][] = [
  [/\b(XR|SR|CR|XL|LA|ER|MR|PR|RETARD|ZOK|PROLONGED|SUSTAINED|EXTENDED|CONTROLLED|DEPOT)\b/, /prolonged-release|modified-release|extended-release/],
  [/\b(ODT|ORODISPERSIBLE|MELT|DISPERSIBLE|DT)\b/, /orodispersible|dispersible|for conventional release oral suspension/],
  [/CHEW/, /chewable/],
  [/EFFERVESC/, /effervescent/],
  [/GASTRO|ENTERIC|\bEC\b/, /gastro-resistant/],
  [/INFUSION/, /for infusion/],
  [/NASAL/, /nasal/],
  [/EYE|OPHTHALMIC/, /eye|ocular/],
]
const UNCONVENTIONAL = /prolonged-release|modified-release|orodispersible|dispersible|chewable|effervescent|gastro-resistant|nasal|eye/

// What SNOMED has as modifications of another substance, though so much of one is not so much of the other as with a salt
const OF_ITS_OWN_STRENGTH = /^peg|^povidone iodine$/i

function getOrSet<K, V>(map: Map<K, V>, key: K, value: () => V): V {
  const existing = map.get(key)
  if (existing) return existing
  const created = value()
  map.set(key, created)
  return created
}

export async function loadClinicalDrugIndex(trx: TrxOrDb): Promise<ClinicalDrugIndex> {
  const clinical_drug_rows = await trx
    .selectFrom('snomed_inferred_canonical_name_and_category as clinical_drug')
    .where('clinical_drug.category', '=', 'clinical drug')
    .select((eb) => [
      asText(eb, 'clinical_drug.id').as('id'),
      'clinical_drug.name',
      eb.selectFrom('snomed_relationship as manufactured_dose_form')
        .innerJoin('snomed_relationship as basic_dose_form', (join) =>
          join.onRef('basic_dose_form.source_id', '=', 'manufactured_dose_form.destination_id')
            .on('basic_dose_form.type_id', '=', HAS_BASIC_DOSE_FORM.id)
            .on('basic_dose_form.active', '=', true))
        .innerJoin('snomed_inferred_canonical_name_and_category as form', 'form.id', 'basic_dose_form.destination_id')
        .whereRef('manufactured_dose_form.source_id', '=', 'clinical_drug.id')
        .where('manufactured_dose_form.type_id', '=', HAS_MANUFACTURED_DOSE_FORM.id)
        .where('manufactured_dose_form.active', '=', true)
        .select('form.name')
        .orderBy('form.name')
        .limit(1)
        .as('basic_dose_form'),
    ])
    .execute()

  const UNIT_TYPES = [
    HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT,
    HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT,
    HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT,
    HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT,
  ]
  const relationships = await trx
    .selectFrom('snomed_relationship as relationship')
    .innerJoin('snomed_inferred_canonical_name_and_category as clinical_drug', (join) =>
      join.onRef('clinical_drug.id', '=', 'relationship.source_id')
        .on('clinical_drug.category', '=', 'clinical drug'))
    .innerJoin('snomed_inferred_canonical_name_and_category as destination', 'destination.id', 'relationship.destination_id')
    .where('relationship.active', '=', true)
    .where('relationship.type_id', 'in', [HAS_PRECISE_ACTIVE_INGREDIENT, HAS_BASIS_OF_STRENGTH_SUBSTANCE, ...UNIT_TYPES].map(({ id }) => id))
    .select((eb) => [
      asText(eb, 'relationship.source_id').as('clinical_drug_id'),
      asText(eb, 'relationship.relationship_group').as('relationship_group'),
      asText(eb, 'relationship.type_id').as('type_id'),
      asText(eb, 'relationship.destination_id').as('destination_id'),
      'destination.name as destination_name',
    ])
    .execute()

  const concrete_values = await trx
    .selectFrom('snomed_relationship_concrete_values as concrete')
    .innerJoin('snomed_inferred_canonical_name_and_category as clinical_drug', (join) =>
      join.onRef('clinical_drug.id', '=', 'concrete.source_id')
        .on('clinical_drug.category', '=', 'clinical drug'))
    .where('concrete.active', '=', true)
    .where(
      'concrete.type_id',
      'in',
      [
        HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE,
        HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE,
        HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE,
        HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE,
      ].map(({ id }) => id),
    )
    .select((eb) => [
      asText(eb, 'concrete.source_id').as('clinical_drug_id'),
      asText(eb, 'concrete.relationship_group').as('relationship_group'),
      asText(eb, 'concrete.type_id').as('type_id'),
      'concrete.value',
    ])
    .execute()

  const modification_rows = await trx
    .selectFrom('snomed_relationship')
    .innerJoin('snomed_inferred_canonical_name_and_category as modification', 'modification.id', 'snomed_relationship.source_id')
    .where('type_id', '=', IS_MODIFICATION_OF.id)
    .where('active', '=', true)
    .select((eb) => [asText(eb, 'source_id').as('source_id'), asText(eb, 'destination_id').as('destination_id'), 'modification.name'])
    .execute()

  const modifications = new Map<string, string[]>()
  const modification_names = new Map<string, string>()
  for (const { source_id, destination_id, name } of modification_rows) {
    if (OF_ITS_OWN_STRENGTH.test(name)) continue
    getOrSet(modifications, source_id, () => []).push(destination_id)
    modification_names.set(source_id, name)
  }

  // Each ingredient of a clinical drug is one relationship group, holding its substances and strengths
  type Group = { substances: Map<string, string>; units: Map<string, { id: string; name: string }>; values: Map<string, number> }
  const groups = new Map<string, Map<string, Group>>()
  const groupOf = (clinical_drug_id: string, relationship_group: string) =>
    getOrSet(
      getOrSet(groups, clinical_drug_id, () => new Map()),
      relationship_group,
      () => ({ substances: new Map(), units: new Map(), values: new Map() }),
    )

  const unit_ids = new Map<string, string>()
  for (const relationship of relationships) {
    const group = groupOf(relationship.clinical_drug_id, relationship.relationship_group)
    if (UNIT_TYPES.some(({ id }) => id === relationship.type_id)) {
      group.units.set(relationship.type_id, { id: relationship.destination_id, name: relationship.destination_name })
      unit_ids.set(relationship.destination_name, relationship.destination_id)
    } else {
      group.substances.set(relationship.type_id, relationship.destination_id)
    }
  }
  // A brand may be measured in units no clinical drug is, such as an actuation
  const other_units = await trx
    .selectFrom('snomed_inferred_canonical_name_and_category')
    .where((eb) =>
      eb.or([
        eb('category', '=', 'unit of presentation'),
        eb.and([eb('category', '=', 'qualifier value'), eb('name', 'in', Object.values(REGULATOR_UNITS))]),
      ])
    )
    .select((eb) => [asText(eb, 'id').as('id'), 'name'])
    .execute()
  for (const { id, name } of other_units) getOrSet(unit_ids, name, () => id)

  for (const concrete of concrete_values) {
    groupOf(concrete.clinical_drug_id, concrete.relationship_group).values.set(concrete.type_id, regulatorNumber(concrete.value.replace(/^#/, '')))
  }

  function strengthOf(
    group: Group,
    numerator: [{ id: string }, { id: string }],
    denominator: [{ id: string }, { id: string }],
  ): (Strength & StrengthInSnomedTerms) | null {
    const [numerator_value_type, numerator_unit_type] = numerator
    const [denominator_value_type, denominator_unit_type] = denominator
    const numerator_value = group.values.get(numerator_value_type.id)
    const numerator_unit = group.units.get(numerator_unit_type.id)
    const denominator_unit = group.units.get(denominator_unit_type.id)
    if (numerator_value == null || !numerator_unit || !denominator_unit) return null
    const denominator_value = group.values.get(denominator_value_type.id) ?? 1
    const numerator_amount = snomedAmount(numerator_unit.name, numerator_value)
    const denominator_amount = snomedAmount(denominator_unit.name, denominator_value)
    return {
      numerator_kind: numerator_amount.kind,
      denominator_kind: denominator_amount.kind,
      ratio: numerator_amount.value / denominator_amount.value,
      numerator_value,
      numerator_unit_id: numerator_unit.id,
      denominator_value,
      denominator_unit_id: denominator_unit.id,
    }
  }

  const clinical_drugs = clinical_drug_rows.map(({ id, name, basic_dose_form }): IndexedClinicalDrug => ({
    id,
    name,
    basic_dose_form,
    ingredients: [...(groups.get(id)?.values() ?? [])].flatMap((group): IndexedIngredient[] => {
      const precise_ingredient_id = group.substances.get(HAS_PRECISE_ACTIVE_INGREDIENT.id)
      if (!precise_ingredient_id) return []
      const basis_of_strength_substance_id = group.substances.get(HAS_BASIS_OF_STRENGTH_SUBSTANCE.id) ?? precise_ingredient_id
      return [{
        precise_ingredient_id,
        basis_of_strength_substance_id,
        base_substance_ids: baseSubstances(modifications, precise_ingredient_id, basis_of_strength_substance_id),
        // Presentation strength (per tablet) first, as it is how the regulator states most strengths
        strengths: [
          strengthOf(
            group,
            [HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE, HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT],
            [HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE, HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT],
          ),
          strengthOf(
            group,
            [HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE, HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT],
            [HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE, HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT],
          ),
        ].filter((strength) => !!strength),
      }]
    }),
  }))

  const clinical_drugs_by_base_substance = new Map<string, Set<IndexedClinicalDrug>>()
  for (const clinical_drug of clinical_drugs) {
    for (const ingredient of clinical_drug.ingredients) {
      for (const substance_id of ingredient.base_substance_ids) getOrSet(clinical_drugs_by_base_substance, substance_id, () => new Set()).add(clinical_drug)
    }
  }

  const strengths_by_basis = new Map<string, Strength[]>()
  for (const { basis_of_strength_substance_id, strengths } of clinical_drugs.flatMap(({ ingredients }) => ingredients)) {
    getOrSet(strengths_by_basis, basis_of_strength_substance_id, () => []).push(...strengths)
  }

  return { clinical_drugs, clinical_drugs_by_base_substance, strengths_by_basis, modifications, modification_names, unit_ids }
}

function baseSubstances(modifications: Map<string, string[]>, ...substance_ids: string[]): Set<string> {
  return new Set(substance_ids.flatMap((substance_id) => [substance_id, ...(modifications.get(substance_id) ?? [])]))
}

type BrandIngredient = {
  substance_id: string
  // The substance its strength is registered as being of, when that is another
  equivalent_to_id?: string
  base_substance_ids: Set<string>
  // What the ingredient's strength could be in SNOMED's terms. Null when it has none, or none we can read.
  strengths: Strength[] | null
}

function regulatorAmount(units: string | undefined, value: number): { kind: Kind; value: number; unit_name: string } | null {
  const unit_name = units && REGULATOR_UNITS[units.toUpperCase().replace(/\s+/g, ' ')]
  if (unit_name) return { ...snomedAmount(unit_name, value), unit_name }
  if (units?.toUpperCase() === 'L') return { kind: 'volume', value: value * 1000, unit_name: 'Milliliter' }
  return null
}

function brandStrengths(
  strength: { value: string; units: string } | null,
  dose: ParsedDoseWhoseIngredientsAreSnomedConcepts,
  form: string,
): Strength[] | null {
  if (!strength) return null
  const numerator = regulatorAmount(strength.units, regulatorNumber(strength.value))
  if (!numerator) return null
  const dose_value = regulatorNumber(dose.value)
  const denominator = regulatorAmount(dose.units, dose_value)
  if (denominator && (denominator.kind === 'volume' || denominator.kind === 'mass')) {
    // A concentration, "125 MG per 5 ML" being 25 mg/mL. In a vial or ampoule it is also what one contains.
    const concentration: Strength = { numerator_kind: numerator.kind, denominator_kind: denominator.kind, ratio: numerator.value / denominator.value }
    return /VIAL|AMPOULE|INJECT|INFUSION|SYRINGE|CARTRIDGE|POWDER/.test(form.toUpperCase())
      ? [concentration, { numerator_kind: numerator.kind, denominator_kind: 'presentation', ratio: numerator.value }]
      : [concentration]
  }
  return [{ numerator_kind: numerator.kind, denominator_kind: 'presentation', ratio: numerator.value / (dose_value > 0 ? dose_value : 1) }]
}

type Assignment = { brand: BrandIngredient; ingredient: IndexedIngredient; strength: StrengthInSnomedTerms }

/*
  Whether a strength is of another salt than the one labelled: 50 mg of metoprolol tartrate is not
  50 mg of metoprolol succinate. It may be of what both are salts of, or be of any salt where the
  label says none. How much water a salt is with is not always labelled.
*/
function isOfAnotherSalt({ modifications, modification_names }: ClinicalDrugIndex, { substance_id, equivalent_to_id }: BrandIngredient, basis_id: string) {
  if (basis_id === substance_id || basis_id === equivalent_to_id) return false
  const labelled_is_of = modifications.get(substance_id) ?? []
  const basis_is_of = modifications.get(basis_id) ?? []
  if (labelled_is_of.includes(basis_id) || basis_is_of.includes(substance_id)) return false
  if (!labelled_is_of.some((base) => basis_is_of.includes(base))) return false
  return withoutWater(modification_names.get(substance_id) ?? '') !== withoutWater(modification_names.get(basis_id) ?? '')
}

// Pairs each of the brand's ingredients with one of the clinical drug's, alike in substance and strength
function assign(index: ClinicalDrugIndex, brand: BrandIngredient[], ingredients: IndexedIngredient[]): Assignment[] | null {
  const [first, ...rest] = brand
  if (!first) return ingredients.length ? null : []
  for (const ingredient of ingredients) {
    if (![...first.base_substance_ids].some((substance_id) => ingredient.base_substance_ids.has(substance_id))) continue
    if (isOfAnotherSalt(index, first, ingredient.basis_of_strength_substance_id)) continue
    const strength = ingredient.strengths.find((snomed) => first.strengths?.some((regulator) => sameStrength(regulator, snomed)))
    if (!strength) continue
    const others = assign(index, rest, ingredients.filter((other) => other !== ingredient))
    if (others) return [{ brand: first, ingredient, strength }, ...others]
  }
  return null
}

// A vaginal cream is no cutaneous one, though both are creams
function ofRouteInName(clinical_drug: IndexedClinicalDrug, { trade_name }: ParsedMedicationWhoseIngredientsAreSnomedConcepts) {
  const route = trade_name.toLowerCase().match(/\b(?:vaginal|nasal)\b/)?.[0]
  return !route || clinical_drug.name.includes(route)
}

// What is a solution or suspension already is no powder to make one of, as what a vial or ampoule contains may be
function isPowderOfALiquid(
  { basic_dose_form }: IndexedClinicalDrug,
  { trade_name }: ParsedMedicationWhoseIngredientsAreSnomedConcepts,
  dose: ParsedDoseWhoseIngredientsAreSnomedConcepts,
) {
  const text = `${trade_name} ${dose.form}`.toUpperCase()
  return basic_dose_form === 'Powder' && /\b(?:SOLUTION|SUSPENSION)\b/.test(text) && !/POWDER|GRANULE|SACHET|INHAL/.test(text)
}

// Narrows clinical drugs alike in ingredients, strength and form by what the medication says of itself
function breakTies(
  clinical_drugs: IndexedClinicalDrug[],
  medication: ParsedMedicationWhoseIngredientsAreSnomedConcepts,
  // The substances as labelled, and those of the clinical drugs that are alike by how much there is in a milliliter or gram
  { stated, by_concentration }: { stated: Set<string>; by_concentration: Set<IndexedClinicalDrug> },
) {
  let remaining = clinical_drugs
  const narrow = (keep: (clinical_drug: IndexedClinicalDrug) => boolean) => {
    const kept = remaining.filter(keep)
    if (kept.length) remaining = kept
  }
  // The salt as labelled
  narrow((clinical_drug) => clinical_drug.ingredients.every((ingredient) => stated.has(ingredient.precise_ingredient_id)))

  const text = `${medication.trade_name} ${medication.form}`.toUpperCase()
  const release = RELEASE_KEYWORDS.find(([keyword]) => keyword.test(text))
  if (release) {
    const [, name_pattern] = release
    narrow((clinical_drug) => name_pattern.test(clinical_drug.name))
  } else {
    narrow((clinical_drug) => !UNCONVENTIONAL.test(clinical_drug.name))
  }
  // A vial known to hold 25 ml is a solution, over a powder alike only in how much the vial contains
  if (!/POWDER/.test(text)) narrow((clinical_drug) => by_concentration.has(clinical_drug))
  narrow((clinical_drug) => clinical_drug.name.includes('conventional release'))
  // A plain tablet rather than one to dissolve, unless the medication says it is soluble
  if (!/SOLUBLE|DISPERS|EFFERVESC/.test(text)) narrow((clinical_drug) => !clinical_drug.name.includes('tablet for '))
  if (/SYRUP|SOLUTION|ELIXIR|LINCTUS/.test(text)) {
    narrow((clinical_drug) => clinical_drug.basic_dose_form === 'Solution' || clinical_drug.basic_dose_form === 'Syrup')
  }
  if (/SUSPENSION/.test(text)) narrow((clinical_drug) => clinical_drug.basic_dose_form === 'Suspension')
  // Injection and infusion are one to a patient: the product for either
  narrow((clinical_drug) => clinical_drug.name.includes('infusion and/or injection'))
  return remaining
}

// The ingredient's strength per one of its dose's measure or unit of presentation, in the regulator's units
function regulatorStrengthInSnomedTerms(
  index: ClinicalDrugIndex,
  strength: { value: string; units: string } | null,
  dose: ParsedDoseWhoseIngredientsAreSnomedConcepts,
  form: string,
): StrengthInSnomedTerms | null {
  if (!strength) return null
  const numerator = regulatorAmount(strength.units, regulatorNumber(strength.value))
  const numerator_unit_id = numerator && index.unit_ids.get(numerator.unit_name)
  if (!numerator || !numerator_unit_id) return null
  const numerator_value = regulatorNumber(strength.value)
  const dose_value = regulatorNumber(dose.value) || 1
  const denominator = regulatorAmount(dose.units, dose_value)
  if (denominator && (denominator.kind === 'volume' || denominator.kind === 'mass')) {
    const denominator_unit_id = index.unit_ids.get(denominator.unit_name)
    if (!denominator_unit_id) return null
    // Per one milliliter (a dose in liters counts in milliliters), or per one of the dose's own unit
    const per_one = denominator.unit_name === 'Milliliter' ? denominator.value : dose_value
    return { numerator_value: significant(numerator_value / per_one), numerator_unit_id, denominator_value: 1, denominator_unit_id }
  }
  const presentation_unit = presentationUnitOf(`${dose.units ?? ''} ${dose.form}`) ??
    // "EACH DOSE" is of whatever the medication is
    (/\bDOSE\b/.test(dose.form.toUpperCase()) ? presentationUnitOf(form) : undefined)
  const denominator_unit_id = presentation_unit && index.unit_ids.get(presentation_unit)
  if (!denominator_unit_id) return null
  return { numerator_value: significant(numerator_value / dose_value), numerator_unit_id, denominator_value: 1, denominator_unit_id }
}

type ParsedIngredientInSnomed = ParsedDoseWhoseIngredientsAreSnomedConcepts['ingredients'][number]

// Where both weights are given, "0,125 MG PRAMIPEXOLE DIHYDROCHLORIDE EQUIVALENT TO PRAMIPEXOLE 0,088 MG", the strength is the salt's
function weighsAnother({ equivalent_to, strength }: ParsedIngredientInSnomed): boolean {
  return typeof equivalent_to === 'object' &&
    (equivalent_to.strength.value !== strength?.value || equivalent_to.strength.units !== strength.units)
}

function equivalentSubstance(ingredient: ParsedIngredientInSnomed): string | undefined {
  return weighsAnother(ingredient) ? undefined : ingredient.equivalent_to_snomed_concept_id
}

/*
  The substance a strength is of when there is no clinical drug to say. "FENTANYL CITRATE 0,0785 MG"
  weighs the citrate, while "FENTANYL CITRATE EQUIVALENT TO FENTANYL 0,05 MG" weighs the fentanyl.
  Registers are also loose, saying "SALBUTAMOL SULPHATE, 100MCG" of 100 micrograms of salbutamol,
  which shows in SNOMED having that strength of salbutamol and none such of the sulfate.
*/
function regulatorBasisOfStrength(
  index: ClinicalDrugIndex,
  ingredient: ParsedIngredientInSnomed,
  strengths: Strength[] | null,
): string {
  const { name, equivalent_to, snomed_concept_id } = ingredient
  if (weighsAnother(ingredient)) return snomed_concept_id
  // "POTASSIUM IODATE EQUIVALENT TO 50 MG IODINE", which is no salt of it
  const equivalent = equivalentSubstance(ingredient)
  if (equivalent) return equivalent

  const [base] = index.modifications.get(snomed_concept_id) ?? []
  if (!base) return snomed_concept_id
  // "ESTRADIOL (AS ESTRADIOL HEMIHYDRATE) 0,5 MG" is of estradiol
  if (equivalent_to || /\(AS\b/.test(name)) return base

  const inSnomed = (substance_id: string) =>
    !!index.strengths_by_basis.get(substance_id)?.some((snomed) => strengths?.some((regulator) => sameStrength(regulator, snomed)))
  return inSnomed(base) && !inSnomed(snomed_concept_id) ? base : snomed_concept_id
}

function presentationUnitOf(form: string): string | undefined {
  const [, presentation_unit] = PRESENTATION_UNITS.find(([pattern]) => pattern.test(form.toUpperCase())) ?? []
  return presentation_unit
}

export function matchClinicalDrugs(index: ClinicalDrugIndex, medication: ParsedMedicationWhoseIngredientsAreSnomedConcepts): ClinicalDrugMatch {
  const [dose, ...other_doses] = medication.doses

  const inRegulatorsTerms = (): ClinicalDrugMatch['ingredients_of_doses'] =>
    medication.doses.map((dose) =>
      dose.ingredients.map((ingredient) => ({
        substance_id: ingredient.snomed_concept_id,
        basis_of_strength_substance_id: regulatorBasisOfStrength(index, ingredient, brandStrengths(ingredient.strength, dose, medication.form)),
        strength: regulatorStrengthInSnomedTerms(index, ingredient.strength, dose, medication.form),
      }))
    )

  // A pack of several kinds of dose is not one clinical drug
  if (!dose || other_doses.length) {
    return {
      clinical_drug_ids: [],
      unmatched_because: dose ? 'a pack of several kinds of dose' : 'no dose',
      ingredients_of_doses: inRegulatorsTerms(),
    }
  }

  const brand = dose.ingredients.map((ingredient): BrandIngredient => ({
    substance_id: ingredient.snomed_concept_id,
    equivalent_to_id: equivalentSubstance(ingredient),
    base_substance_ids: baseSubstances(index.modifications, ingredient.snomed_concept_id),
    strengths: brandStrengths(ingredient.strength, dose, medication.form),
  }))

  if (brand.some(({ strengths }) => !strengths)) {
    return { clinical_drug_ids: [], unmatched_because: 'a strength not understood', ingredients_of_doses: inRegulatorsTerms() }
  }

  // The clinical drugs with exactly these ingredients
  const containing = brand.map(({ base_substance_ids }) =>
    new Set([...base_substance_ids].flatMap((substance_id) => [...(index.clinical_drugs_by_base_substance.get(substance_id) ?? [])]))
  )
  const [first_containing, ...other_containing] = containing
  // Doxorubicin in liposomes is given in other amounts than doxorubicin, though SNOMED has it as a modification of it
  const liposomal = dose.ingredients.some(({ name }) => /LIPOSOM/.test(name.toUpperCase()))
  const with_ingredients = [...(first_containing ?? [])].filter((clinical_drug) =>
    clinical_drug.ingredients.length === brand.length && other_containing.every((others) => others.has(clinical_drug)) &&
    (!liposomal || clinical_drug.name.includes('liposome'))
  )

  const isPerPresentation = ({ denominator_kind }: Strength) => denominator_kind === 'presentation'
  const assigned = with_ingredients.flatMap((clinical_drug) => {
    const assignments = assign(index, brand, clinical_drug.ingredients)
    if (!assignments) return []
    const by_presentation_only = assignments.every(({ brand, ingredient }) =>
      ingredient.strengths.every((snomed) => isPerPresentation(snomed) || !brand.strengths?.some((regulator) => sameStrength(regulator, snomed)))
    )
    return [{ clinical_drug, assignments, by_presentation_only }]
  })

  // The form must agree when it is known: a cream is never an oral tablet
  const ofForm = (form: string) => {
    const basic_dose_forms = basicDoseFormsFor(form)
    return assigned.filter(({ clinical_drug }) =>
      ofRouteInName(clinical_drug, medication) && !isPowderOfALiquid(clinical_drug, medication, dose) &&
      (!basic_dose_forms || !clinical_drug.basic_dose_form || basic_dose_forms.has(clinical_drug.basic_dose_form))
    )
  }
  const of_medication_form = ofForm(medication.form)
  // A form taken from the trade name can be mistaken where the dose's is not: ADVIL LIQUI-GELS are capsules
  const of_dose_form = basicDoseFormsFor(dose.form) ? ofForm(dose.form) : []
  const of_form = of_medication_form.length ? of_medication_form : of_dose_form

  const stated = new Set(brand.map(({ substance_id }) => substance_id))
  const by_concentration = new Set(of_form.flatMap(({ clinical_drug, by_presentation_only }) => by_presentation_only ? [] : [clinical_drug]))
  const matched = new Set(breakTies(of_form.map(({ clinical_drug }) => clinical_drug), medication, { stated, by_concentration }))
  const matches = of_form.filter(({ clinical_drug }) => matched.has(clinical_drug))

  const [only, ...others] = matches
  if (!only || others.length) {
    const unmatched_because = !with_ingredients.length
      ? 'no clinical drug of these ingredients'
      : !assigned.length
      ? 'no clinical drug of these strengths'
      : !of_form.length
      ? 'no clinical drug of this form'
      : 'several clinical drugs fit'
    return { clinical_drug_ids: matches.map(({ clinical_drug }) => clinical_drug.id), unmatched_because, ingredients_of_doses: inRegulatorsTerms() }
  }

  // Precisely one clinical drug, whose substances and strengths are the ones to record
  return {
    clinical_drug_ids: [only.clinical_drug.id],
    unmatched_because: null,
    ingredients_of_doses: [only.assignments.map(({ brand, ingredient, strength }) => ({
      substance_id: brand.substance_id,
      // Said to be of erythromycin, it is not of erythromycin estolate though SNOMED may have that strength of it
      basis_of_strength_substance_id: brand.equivalent_to_id ?? ingredient.basis_of_strength_substance_id,
      strength: {
        numerator_value: strength.numerator_value,
        numerator_unit_id: strength.numerator_unit_id,
        denominator_value: strength.denominator_value,
        denominator_unit_id: strength.denominator_unit_id,
      },
    }))],
  }
}
