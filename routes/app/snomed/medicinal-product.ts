import type { LoggedInHealthWorkerContext, RenderedSnomedConcept, TrxOrDb } from '../../../types.ts'
import { MedicinalProductSearchResult, snomed_concept_medicinal_product } from '../../../db/models/snomed_concept_medicinal_product.ts'
import { jsonSearchHandler } from '../../../util/jsonSearchHandler.ts'

/*
  One thing a health worker may pick when searching for a medication: a medicinal product, or
  one of its brands. Each is picked on its own, so a medicinal product is followed by its brands.
*/
export type MedicationSearchOption = {
  // The medicinal product's SNOMED id, or the brand's medication_id
  id: string
  // "Cetirizine", or the brand's trade name
  name: string
  // For a brand, the medicinal product it is, with its strength, and its form ("Cetirizine 10 mg tablet")
  description: string | null
  // The medicinal product, even for a brand
  snomed_concept: RenderedSnomedConcept
  medication_id: string | null
  brand_name: string | null
}

function searchOptions(result: MedicinalProductSearchResult): MedicationSearchOption[] {
  const snomed_concept: RenderedSnomedConcept = { snomed_concept_id: result.id, name: result.name, category: 'medicinal product' }
  return [
    { id: result.id, name: result.display, description: null, snomed_concept, medication_id: null, brand_name: null },
    ...result.brands.map((brand) => ({
      id: brand.medication_id,
      name: brand.name,
      description: brand.detail,
      snomed_concept,
      medication_id: brand.medication_id,
      brand_name: brand.name,
    })),
  ]
}

const medication_search = {
  async search(
    trx: TrxOrDb,
    search_terms: Parameters<typeof snomed_concept_medicinal_product.search>[1],
    opts: { page: number; rows_per_page?: number },
  ) {
    const found = await snomed_concept_medicinal_product.search(trx, search_terms, opts)
    return { ...found, results: found.results.flatMap(searchOptions) }
  },
}

export const handler = jsonSearchHandler<
  Parameters<typeof snomed_concept_medicinal_product.search>[1],
  MedicationSearchOption,
  LoggedInHealthWorkerContext
>(medication_search)
