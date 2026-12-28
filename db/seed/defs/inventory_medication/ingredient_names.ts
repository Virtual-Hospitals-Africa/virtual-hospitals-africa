import uniq from '../../../../util/uniq.ts'

/*
  Names the registers give ingredients, and the term SNOMED has for them, where the most alike of
  its terms is of another substance: "Sorbic acid" for "ASORBIC ACID". Checked by hand.
*/
export const KNOWN_AS: Record<string, string> = {
  // Misspelled or cut short
  'AMLODIPINE (AS BESYLATE SALT)': 'Amlodipine besilate',
  'ASORBIC ACID': 'Ascorbic acid',
  'BENZYLCONIUM CHLORIDE': 'Benzalkonium chloride',
  'ESTIROL': 'Estriol',
  'HYDROXYPROPYLMETHYL CELULLOSE': 'Hypromellose',
  'DICLOFENAC HYDROXYETHYLPYRROLIDINE': 'Diclofenac epolamine',
  'HYDROXYPROYLMETHYLCELLULOSE': 'Hypromellose',
  'IRON SUGAR': 'Iron sucrose',
  'LACTOSE-MONOHYDRAT E': 'Lactose',
  'SOLUTION CONTAINS: BIMATOPROST': 'Bimatoprost',
  'VITAMINACETATE': 'Retinol acetate',

  // By another name
  'ALCOHOL': 'Ethanol',
  'ALCOHOL,95%': 'Ethanol',
  'DEHYDRATED ALCOHOL E': 'Ethanol',
  'BOTULINUM NEUROTOXIN TYPE': 'Botulinum toxin type A',
  'CLOSTRIDIUM BOTULINUM TOXIN TYPE': 'Botulinum toxin type A',
  'CLOSTRIDIUM BOTULINUM TYPE A TOXINHAEMAGGLUTININ COMPLEX': 'Botulinum toxin type A',
  'DEOXYRIBONUCLEASE ALPHA': 'Dornase alfa',
  'ERYTHROPOIETIN HUMAN RECOMBINANT': 'Erythropoietin',
  'ERYTHROPOIETIN RECOMBINANT HUMAN': 'Erythropoietin',
  'GINGER TINCTURE': 'Ginger',
  'GLUCAGON HYDROCHLORIDE BIO-SYNTHETIC': 'Glucagon hydrochloride',
  'IRON HYDROXIDE': 'Ferric hydroxide',
  'MERCUROCHROME': 'Merbromin',
  'MITOMYCIN CRYSTALLINE': 'Mitomycin',
  'PHOSPHOLIPIDS (BERACTANT)': 'Beractant',
  'RHUBARB DRY EXTRACT': 'Rhubarb',
  'SENNA EXTRACT': 'Senna',
  'SENNA FOLIUM POWDER': 'Senna',
  'SENNA LEAVES': 'Senna',
  'SENNOSIDES': 'Sennoside',
  'SILYMARIN': 'Silybum marianum extract',
  'SODIUM 4-AMINO-2-HYDROXYBENZOATE DIHYDRATE': 'Aminosalicylate sodium',
  'TIN DICHLORIDE': 'Stannous chloride',
  'TRISODIUM CITRATE': 'Sodium citrate',
  'VITAMIN A ACETATE': 'Retinol acetate',
  'WATER FOR INJECTION': 'Water',

  // A term SNOMED has of dihydrofolic acid too
  'LEUCOVORIN': 'Folinic acid',
  // A term SNOMED has of menotropin too, which it has no medicinal product of
  'MENOTROPHIN': 'Human menopausal gonadotropin',

  // Of the very salt or hydrate, which other names would only be looked up without
  'AND HISTIDINE HYDROCHLORIDE MONOHYDRATE': 'Histidine monohydrochloride monohydrate',
  'BETAHISTINE HYDROCHLORIDE': 'Betahistine dihydrochloride',
  'CHROMIUM (III) CHLORIDE HEXAHYDRATE': 'Chromium trichloride hexahydrate',
  'DEXTROSE ANHYDROUS': 'Anhydrous glucose',
  'DEXTROSE MONOHYDRATE': 'Glucose monohydrate',
  'FLUPENTHIXOL HYDROCHLORIDE': 'Flupentixol hydrochloride',
  'METOCLOPRAMIDE MONOHYDROCHLORIDE': 'Metoclopramide hydrochloride',
  'NORADRENALINE (NOREPINEPHRINE) TARTRATE': 'Norepinephrine bitartrate',
  'NORADRENALINE TARTRATE': 'Norepinephrine bitartrate',
  'PEMETREXED SODIUM': 'Pemetrexed disodium',
  'SODIUM ACID PHOSPHATE DIHYDRATE': 'Monobasic sodium phosphate dihydrate',
  'SUGAMMADEX OCTASODIUM': 'Sugammadex sodium',
  'SUNITINIB MALEATE': 'Sunitinib malate',

  // SNOMED has no insulin that is both soluble and isophane, but as two ingredients
  'BIO-SYNTHETIC BIPHASIC HUMAN INSULIN': 'Human insulin',
  'BIOSYNTHETIC HUMAN INSULIN (30 % SOLUBLE INSULIN AND 70 % ISOPHANE INSULIN)': 'Human insulin',
  'BIPHASIC INSULIN INJECTION HUMAN': 'Human insulin',

  // The registers say "SODIUM ACID PHOSPHATE" of the monobasic one, which SNOMED calls "Sodium phosphate" too
  'ACID SODIUM PHOSPHATE DIHYDRATE': 'Monobasic sodium phosphate dihydrate',
  'ANHYDROUS SODIUM PHOSPHATE': 'Dibasic sodium phosphate anhydrous',
  'SODIUM PHOSPHATE': 'Dibasic sodium phosphate',
  'SODIUM PHOSPHATE DODECAHYDRATE': 'Dibasic sodium phosphate',
  'SODIUM PHOSPHATE HEPTAHYDRATE': 'Dibasic sodium phosphate heptahydrate',
}

/*
  Names of what SNOMED does not have, nor has what it is a salt of, and those that name no one
  substance. The most alike of its terms is of another: "Rilpivirine" for "DAPIVIRINE". Medications
  of them are not imported. Checked by hand.
*/
export const NOT_IN_SNOMED = new Set([
  'CAMPHOR OIL',
  'CAMPHOR OIL RECTIFIED',
  // Far weaker than the opium tincture SNOMED does have
  'CAMPHORATED OPIUM TINCTURE',
  'COUGH STOP MIXTURE',
  'DANOFLOXACIN',
  'DAPIVIRINE',
  'HEMOGLOBIN GLUTAMER-250',
  'INVERT SUGAR',
  // Of several electrolytes besides the glucose
  'MAINTELYTE (WITH GLUCOSE)',
  'PINE WHITE COMPOUND EXTRACT',
  'PROTEIN HYDROLYSATE',
  'PROTEIN SUCCINYLATE',
  'RIAMILOVIR SODIUM DIHYDRATE',
  "RINGER'S LACTATE",
  'SODIUM HYDROGEN SULPHATE',
  'UNDECYLENIC ACID ALKYLOLAMIDE',
  'WHITE LINIMENT',

  // A salt, but not of what
  'HYDROBROMIDE',
  'HYDROCHLORIDE',

  // What is left of a name with a comma or semicolon in it
  'ORAL)',
  'RAW)',
  'TYPE 2',
  'TYPE 3)',
])

const WATER = /\b(?:ANHYDROUS|HYDROUS|(?:HEMI|MONO|SESQUI|DI|TRI|TETRA|PENTA|HEXA|HEPTA|DODECA|HEMIPENTA)?HYDRATE)\b/g

const AMOUNT = /(?:^|\s+)\d+(?:\.\d+)?\s*(?:MG|UG|G|M)$/

const SALT =
  /\s+(?:(?:DI|MONO)?HYDROCHLORIDE|HYDROBROMIDE|BENZOATE|BESYLATE|BESILATE|CAMSYLATE|FUMARATE|HYDROGEN SULFATE|MALEATE|MESYLATE|MESILATE|(?:DI|TRI|OCTA)?SODIUM|SUCCINATE|TARTRATE)$/

const tidy = (name: string) => name.replace(/\s+/g, ' ').trim()

// The name but for how much water it is with: "PANTOPRAZOLE SODIUM" for "Pantoprazole sodium sesquihydrate"
export function withoutWater(name: string): string {
  return tidy(name.toUpperCase().replace(WATER, ''))
}

/*
  What to look an ingredient up as, from its very name to the least particular that is still of the
  same substance: "CALCIUM FOLINATE PENTAHYDRATE" and then "CALCIUM FOLINATE". None where SNOMED is
  known not to have it.
*/
export function namesOfIngredient(registered_name: string): string[] {
  const name = tidy(registered_name)
  if (KNOWN_AS[name]) return [KNOWN_AS[name]]
  // "800 MG" and "ANHYDROUS" say how much and of what kind, but not what
  if (NOT_IN_SNOMED.has(name) || !withoutWater(name.replace(AMOUNT, ''))) return []

  const without_slips = tidy(
    name
      .replace(/^AND\s+/, '')
      .replace(/(?<!\bVITAMIN)\s+(?:AND|BP|USP|A|E|O)$/, '')
      // What it weighs, where its strength was read from what that is equivalent to
      .replace(AMOUNT, '')
      .replaceAll('SULPH', 'SULF'),
  )
  const [, base, salt] = without_slips.match(/^([^(]+?)\s*\(AS ([^)]+)\)$/) ?? []
  // "ROSUVASTATIN (AS ROSUVASTATIN CALCIUM)" and "CASPOFUNGIN (AS ACETATE)"
  const as_salt = salt ? [salt.includes(base) ? salt : `${base} ${salt}`] : []
  // An isotope is of another substance: "SODIUM IODIDE (131 I)"
  const without_parentheses = tidy(without_slips.replace(/\([^)\d]*\)/g, ''))
  const without_water = withoutWater(without_parentheses)
  return uniq([name, without_slips, ...as_salt, without_parentheses, without_water, without_water.replace(SALT, '')]).filter(Boolean)
}

/*
  What to look up that which an ingredient is registered as equivalent to: "IODINE" for "ORGANICALLY
  BOUND IODINE", and "MEROPENEM" for "MEROPENEM ANHYDROUS", which is how strengths of it are given.
*/
export function namesOfEquivalent(equivalent_to: string): string[] {
  const name = tidy(equivalent_to.replace(/\b(?:ORGANICALLY BOUND|AVAILABLE|ELEMENTAL|FREE|BASE|ANHYDROUS)\b/g, ''))
  return KNOWN_AS[name] ? [KNOWN_AS[name]] : uniq([name, withoutWater(name)]).filter(Boolean)
}
