import { uniqBy } from '../../../../util/uniqBy.ts'

export type ParsedIngredient = {
  name: string
  equivalent_to?: string | {
    name: string
    strength: {
      value: string
      units: string
    }
  }
  strength: null | {
    value: string
    units: string
  }
}

export type ParsedDoseBase<Ingredient> = {
  value: string
  units?: string
  form: string
  ingredients: Ingredient[]
}

export type ParsedDose = ParsedDoseBase<ParsedIngredient>
export type ParsedDoseWhoseIngredientsAreSnomedConcepts = ParsedDoseBase<
  ParsedIngredient & {
    snomed_concept_id: string
    // The substance it is registered as equivalent to, when SNOMED has that
    equivalent_to_snomed_concept_id?: string
  }
>

export type ParsedMedicationBase<Dose> = {
  form: string
  routes: string[]
  doses: Dose[]
  trade_name: string
  registration_no: string
  applicant_name: string
  manufacturers: string
  country: string
  // What it contains in the register's own words, to show for those that can't be imported
  register_says?: string
}

export type ParsedMedication = ParsedMedicationBase<ParsedDose>

export type ParsedMedicationWhoseIngredientsAreSnomedConcepts = ParsedMedicationBase<ParsedDoseWhoseIngredientsAreSnomedConcepts>

// An active ingredient as SNOMED would state it, see db/seed/defs/inventory_medication/clinical_drugs.ts
export type MedicationIngredientInSnomedTerms = {
  substance_id: string
  basis_of_strength_substance_id: string
  strength: null | {
    numerator_value: number
    numerator_unit_id: string
    denominator_value: number
    denominator_unit_id: string
  }
}

export type ParsedMedicationWithSnomedConceptMedicinalProduct = ParsedMedicationWhoseIngredientsAreSnomedConcepts & {
  // The medicinal product, as in "Product containing only amoxicillin"
  snomed_concept_id: string
  // The clinical drug it is, when known precisely
  clinical_drug_id: string | null
  // Those of each of its doses, in the order of its doses
  ingredients_of_doses: MedicationIngredientInSnomedTerms[][]
}

export const unaffiliated_form_to_route: Record<string, string[]> = {
  BALSAM: ['ORAL', 'TOPICAL'],
  CAPSULE: ['ORAL', 'RECTAL', 'VAGINAL'],
  CREAM: ['TOPICAL', 'VAGINAL', 'RECTAL'],
  GEL: ['ORAL', 'TOPICAL'],
  INJECTABLE: ['INJECTION'],
  INHALATION: ['INHALATION'],
  LIQUID: ['INHALATION', 'INJECTION', 'ORAL', 'TOPICAL'],
  LOTION: ['TOPICAL'],
  PELLET: ['ORAL', 'RECTAL', 'VAGINAL'],
  SOLUTION: ['INJECTION', 'ORAL', 'INHALATION', 'TOPICAL'],
  SUSPENSION: ['ORAL', 'INJECTION'],
  TABLET: ['ORAL', 'RECTAL', 'VAGINAL', 'SUBLINGUAL', 'BUCCAL'],
  'TABLET, COATED': ['ORAL', 'RECTAL', 'VAGINAL', 'SUBLINGUAL', 'BUCCAL'],
  VACCINE: ['ORAL', 'INJECTION'],
  WAFER: ['TOPICAL'],
  // SA-specific forms
  AMPOULE: ['INJECTION'],
  DROPS: ['TOPICAL', 'ORAL'],
  LOZENGE: ['ORAL'],
  OINTMENT: ['TOPICAL'],
  PATCH: ['TOPICAL'],
  POWDER: ['ORAL', 'TOPICAL'],
  SACHET: ['ORAL'],
  SPRAY: ['NASAL', 'ORAL', 'TOPICAL'],
  SUPPOSITORY: ['RECTAL', 'VAGINAL'],
  SYRINGE: ['INJECTION'],
  SYRUP: ['ORAL'],
  VIAL: ['INJECTION'],
  // SA tablet variants
  'FILM-COATED TABLET': ['ORAL'],
  'FILM COATED TABLET': ['ORAL'],
  'ACTIVE TABLET': ['ORAL'],
  'EFFERVESCENT TABLET': ['ORAL'],
  'ORODISPERSIBLE TABLET': ['ORAL'],
  'CHEWABLE TABLET': ['ORAL'],
  'CHEW TABLET': ['ORAL'],
  'DISPERSIBLE TABLET': ['ORAL'],
  'UNCOATED TABLET': ['ORAL'],
  'ENTERIC COATED TABLET': ['ORAL'],
  'GASTRO-RESISTANT TABLET': ['ORAL'],
  'PROLONGED RELEASE TABLET': ['ORAL'],
  'SUSTAINED RELEASE  FILM COATED TABLET': ['ORAL'],
  'SUBLINGUAL TABLET': ['SUBLINGUAL'],
  'VAGINAL TABLET': ['VAGINAL'],
  'PINK TABLET': ['ORAL'],
  'BROWN TABLET': ['ORAL'],
  // SA capsule variants
  'HARD CAPSULE': ['ORAL'],
  'SOFTGEL CAPSULE': ['ORAL'],
  'CAPSULE FOR INHALATION': ['INHALATION'],
  'INHALATION CAPSULE': ['INHALATION'],
  'SPRINKLE CAPSULE': ['ORAL'],
  // SA syringe/injection containers
  'PRE-FILLED SYRINGE': ['INJECTION'],
  'PRE-FILLED SYRINGE OR PEN': ['INJECTION'],
  'PENFILL CARTRIDGE': ['INJECTION'],
  CARTRIDGE: ['INJECTION'],
  'SINGLE DOSE VIAL': ['INJECTION'],
  INJECTION: ['INJECTION'],
  INFUSION: ['INJECTION'],
  'INFUSION SOLUTION': ['INJECTION'],
  'INFUSION BAG': ['INJECTION'],
  'STERILE SOLUTION': ['INJECTION'],
  'STERILE EMULSION': ['INJECTION'],
  CONCENTRATE: ['INJECTION'],
  DEPOT: ['INJECTION'],
  BAG: ['INJECTION'],
  'ONE ML INJECTION': ['INJECTION'],
  'OILY SOLUTION': ['INJECTION'],
  // SA inhalation variants
  EMULSION: ['INJECTION', 'TOPICAL'],
  'METERED DOSE': ['INHALATION'],
  'DELIVERED DOSE': ['INHALATION'],
  'METERED ACTUATION': ['INHALATION'],
  ACTUATION: ['INHALATION'],
  'SINGLE ACTUATION': ['INHALATION'],
  'SINGLE INHALATION': ['INHALATION'],
  PUFF: ['INHALATION'],
  'METERED-DOSE': ['INHALATION'],
  'UNIT DOSE': ['INHALATION'],
  BLISTER: ['INHALATION'],
  RESPULE: ['INHALATION'],
  AEROSOL: ['INHALATION', 'TOPICAL'],
  CYLINDER: ['INHALATION'],
  CONTAINER: ['INHALATION'],
  'DOSAGE UNIT': ['INHALATION'],
  // SA nasal/spray variants
  'METERED SPRAY': ['NASAL', 'ORAL', 'TOPICAL'],
  'METERED DOSE SPRAY': ['NASAL', 'ORAL', 'TOPICAL'],
  'SPRAY ACTUATION': ['NASAL', 'ORAL', 'TOPICAL'],
  'SINGLE DOSE NASAL SPRAY': ['NASAL'],
  'NASAL SPRAY DEVICE': ['NASAL'],
  'DROPS OR METERED SPRAY': ['NASAL', 'TOPICAL'],
  'ORAL SPRAY SOLUTION': ['ORAL'],
  'SPRAY SOLUTION': ['TOPICAL'],
  // SA ophthalmic
  'EYE DROPS': ['OPHTHALMIC'],
  'OPHTHALMIC SUSPENSION': ['OPHTHALMIC'],
  'OPHTHALMIC OINTMENT': ['OPHTHALMIC'],
  'OPHTHALMIC SOLUTION': ['OPHTHALMIC'],
  // SA oral forms
  ELIXIR: ['ORAL'],
  GRANULES: ['ORAL'],
  CAPLET: ['ORAL'],
  GUM: ['ORAL'],
  MIXTURE: ['ORAL', 'INJECTION'],
  TEA: ['ORAL'],
  LEAVES: ['ORAL'],
  SALT: ['ORAL'],
  'ML ELIXIR': ['ORAL'],
  // SA topical
  IMPLANT: ['INJECTION'],
  'INTRAVITREAL IMPLANT': ['INJECTION'],
  OIL: ['TOPICAL'],
  PLASTER: ['TOPICAL'],
  FOAM: ['TOPICAL'],
  'CUTANEOUS FOAM': ['TOPICAL'],
  SHAMPOO: ['TOPICAL'],
  'MEDICATED DISC': ['TOPICAL'],
  'MEDICATED DISK': ['TOPICAL'],
  'TRANSDERMAL THERAPEUTIC SYSTEM': ['TOPICAL'],
  DRESSING: ['TOPICAL'],
  SWAB: ['TOPICAL'],
  'SWAB IS IMPREGNATED WITHSOLUTION': ['TOPICAL'],
  STICK: ['TOPICAL'],
  LACQUER: ['TOPICAL'],
  JELLY: ['TOPICAL'],
  JAR: ['TOPICAL'],
  'AQUEOUS GEL': ['TOPICAL'],
  'RECONSTITUTED GEL': ['TOPICAL'],
  'TOPICAL SUSPENSION': ['TOPICAL'],
  GRAM: ['TOPICAL'],
  'GRAM OF CREAM': ['TOPICAL'],
  'GRAM OINTMENT': ['TOPICAL'],
  'GRAM SOLUTION': ['TOPICAL'],
  G: ['TOPICAL'],
  'SQUARE CM PATCH': ['TOPICAL'],
  'NAIL LACUER': ['TOPICAL'],
  TOWLETTE: ['TOPICAL'],
  TOWELETTTE: ['TOPICAL'],
  // SA vaginal
  PESSARY: ['VAGINAL'],
  'VAGINAL RING': ['VAGINAL'],
  'VAGINAL SUPPOSITORY': ['VAGINAL'],
  'VAGINAL CREAM': ['VAGINAL'],
  'VAGINAL GEL': ['VAGINAL'],
  OVULE: ['VAGINAL'],
  TAMPON: ['VAGINAL'],
  SPONGE: ['VAGINAL'],
  'INTRAUTERINE SYSTEM': ['VAGINAL'],
  'IUD SYSTEM': ['VAGINAL'],
  DEVICE: ['VAGINAL'],
  SYSTEM: ['VAGINAL'],
  // SA rectal
  ENEMA: ['RECTAL'],
  'RECONSTITUTED ENEMA': ['RECTAL'],
  // SA suspension/solution variants
  'RECONSTITUTED SUSPENSION': ['ORAL'],
  'VISCOUS SUSPENSION': ['ORAL', 'TOPICAL'],
  // SA container/packaging forms
  BOTTLE: ['ORAL', 'TOPICAL'],
  'BLISTER PACK': ['ORAL'],
  'SINGLE BLISTER PACK': ['INJECTION'],
  PACK: ['ORAL'],
  'COMBI PACK': ['ORAL'],
  COMBIPACK: ['ORAL'],
  'COMBINATION PACK': ['INJECTION'],
  'DUAL-PACK': ['VAGINAL'],
  WALLET: ['ORAL'],
  PACKET: ['ORAL'],
  POUCH: ['ORAL'],
  'POUCH OR SCOOP': ['ORAL'],
  'INDIVIDUALLY WRAPPED POWDER': ['ORAL'],
  ML: ['INJECTION', 'TOPICAL'],
  'ML SOLUTION': ['INJECTION', 'TOPICAL'],
  'ML OF SOLUTION': ['INJECTION', 'TOPICAL'],
  'I ML': ['INJECTION'],
  MILLILITRE: ['INJECTION', 'TOPICAL'],
  // SA edge cases
  STENT: ['INJECTION'],
  PREMIX: ['ORAL'],
  LIQUER: ['ORAL'],
  KIT: ['INJECTION'],
  UNIT: ['INJECTION'],
  'WHEN DILUTED': ['INJECTION'],
  'FENWAL BLOOD-PACK UNID -ADSOL': ['INJECTION'],
}

// These are forms with a clear singular dosage.
// Other forms, like ointments or syrups
export const forms_with_singular_doses = [
  'TABLET',
  'INJECTION',
  'IMPLANT',
  'SUPPOSITORY',
  'INFUSION',
  'CAPSULE',
  'VACCINE',
  'LOZENGE',
  'INHALATION',
  'PELLET',
]

// The registers at times list an ingredient twice over: "ARIPIPRAZOLE 5,0 mg ARIPIPRAZOLE 5,0 mg"
export function withoutRepeats(ingredients: ParsedIngredient[]): ParsedIngredient[] {
  return uniqBy(ingredients, ({ name, strength }) => JSON.stringify([name, strength]))
}

export const LIQUID_FORMS = /SOLUTION|DROPS|SUSPENSION|INJECT|INFUSION|LIQUID|LIQUER|SYRUP|ELIXIR|MIXTURE|LINCTUS|EMULSION|LOTION/
export const FORMS_BY_WEIGHT = /CREAM|OINTMENT|GEL|JELLY|POWDER|PASTE|SHAMPOO/

/*
  What a percentage is of, as 2% is 2 g in 100 ml of a suspension but in 100 g of a cream.
  Null when it can't be told, as with a gas.
*/
export function percentageOf({ value, qualifier, form }: { value: string; qualifier: string | undefined; form: string }) {
  const of_volume = { units: 'G', dosage_units: 'ML' }
  const of_weight = { units: 'G', dosage_units: 'G' }
  if (Number(value) > 100) return null
  if (qualifier) {
    const by = qualifier.replace('/', '').replaceAll('M', 'W')
    if (by === 'VV') return { units: 'ML', dosage_units: 'ML' }
    if (by === 'WV') return of_volume
    // Infusions and injections are made up by volume, even where registered as 0.9% W/W
    return /INJECT|INFUSION/.test(form) ? of_volume : of_weight
  }
  // The pure substance, not 100 g of it in 100 ml
  if (Number(value) === 100) return of_weight
  if (LIQUID_FORMS.test(form)) return of_volume
  return FORMS_BY_WEIGHT.test(form) ? of_weight : null
}

export const unique_snomed_administration_methods = [
  'Administer' as const,
  'Instill' as const,
  'Spray' as const,
  'Inhale' as const,
  'Inject' as const,
  'Gargle' as const,
  'Orodisperse' as const,
  'Chew' as const,
  'Suck' as const,
  'Insufflate' as const,
  'Implantation' as const,
  'Dose form administration method' as const,
  'Apply' as const,
  'Insert' as const,
  'Rinse' as const,
  'Dialysis system' as const,
  'Swallow' as const,
  'Infuse' as const,
  'Rinse or wash' as const,
  'Bathe' as const,
]

export type AdministrationMethod = typeof unique_snomed_administration_methods[number]

export const administration_methods_to_routes: Record<AdministrationMethod, string[]> = {
  'Administer': ['ORAL', 'INJECTION', 'TOPICAL', 'INHALATION', 'NASAL', 'OPHTHALMIC', 'RECTAL', 'VAGINAL'],
  'Instill': ['OPHTHALMIC', 'NASAL', 'ORAL'],
  'Spray': ['NASAL', 'ORAL', 'TOPICAL', 'INHALATION'],
  'Inhale': ['INHALATION'],
  'Inject': ['INJECTION'],
  'Gargle': ['ORAL'],
  'Orodisperse': ['ORAL'],
  'Chew': ['ORAL'],
  'Suck': ['ORAL'],
  'Insufflate': ['INHALATION', 'NASAL'],
  'Implantation': ['INJECTION'],
  'Dose form administration method': ['ORAL', 'INJECTION', 'TOPICAL', 'INHALATION', 'NASAL', 'OPHTHALMIC', 'RECTAL', 'VAGINAL'],
  'Apply': ['TOPICAL', 'VAGINAL', 'RECTAL'],
  'Insert': ['VAGINAL', 'RECTAL'],
  'Rinse': ['ORAL', 'TOPICAL'],
  'Dialysis system': ['INJECTION'],
  'Swallow': ['ORAL'],
  'Infuse': ['INJECTION'],
  'Rinse or wash': ['ORAL', 'TOPICAL'],
  'Bathe': ['TOPICAL'],
}
