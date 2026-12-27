import { z } from 'zod'
import type { LoggedInHealthWorkerContext } from '../../../types.ts'
import { snomed_concept_medicinal_product } from '../../../db/models/snomed_concept_medicinal_product.ts'
import { MEDICATION_CATEGORIES } from '../../../shared/medications.ts'
import { assertOr400 } from '../../../util/assertOr.ts'
import { json } from '../../../util/responses.ts'

const MedicationSearchParams = z.object({
  name: z.string().min(1),
  category: z.enum(MEDICATION_CATEGORIES),
  medication_id: z.string().uuid().optional(),
})

/*
  The medicinal product a medication on record is of, given its concept and, when it is a brand, its
  medication_id, so that its details can be chosen again.
*/
export const handler = {
  async GET(ctx: LoggedInHealthWorkerContext) {
    const { success, data } = MedicationSearchParams.safeParse(Object.fromEntries(ctx.url.searchParams))
    assertOr400(success, 'Must provide the name and category of a medication')
    const { name, category, medication_id } = data
    return json(
      await snomed_concept_medicinal_product.productOf(ctx.state.trx, {
        snomed_concept: { atom: 'snomed_concept', name, category },
        medication_id: medication_id ?? null,
      }),
    )
  },
}
