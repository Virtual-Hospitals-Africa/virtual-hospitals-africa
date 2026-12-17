import compact from '../util/compact.ts'

/*
  "Product containing only amoxicillin and clavulanic acid" -> "amoxicillin + clavulanic acid"
  "Product containing only amoxicillin in oral dose form" -> "amoxicillin"
  A medicinal product is named for its active ingredients, which is how people refer to it.
*/
export function activeIngredientsDisplay(medicinal_product_name: string): string {
  return medicinal_product_name
    .replace(/^Product containing (only |precisely )?/i, '')
    .replace(/ in .* dose form$/i, '')
    .replaceAll(/,? and /g, ' + ')
    .replaceAll(', ', ' + ')
}

// "Clavulanic acid" -> "clavulanic acid", leaving an acronym ("DNA") as it is
function lowerFirst(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name
}

/*
  Each ingredient with its strength, and what that strength is per when it is not per unit of presentation:
    "Amoxicillin 500 mg", "Amoxicillin 25 mg/mL",
    "Amoxicillin 400 mg + clavulanic acid 57 mg per mL"
*/
export function ingredientStrengthsDisplay(
  ingredients: { name: string; strength: { value: number; units: string } }[],
  // "mL", "24 h", or null for a strength per tablet, capsule...
  per: string | null,
): string {
  const each = ingredients.map(({ name, strength }) => `${lowerFirst(name)} ${strength.value} ${strength.units}`)
  const display = each.length > 1 ? compact([each.join(' + '), per && `per ${per}`]).join(' ') : compact([each[0], per]).join('/')
  return display[0].toUpperCase() + display.slice(1)
}
