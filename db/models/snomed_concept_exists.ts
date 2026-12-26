import { SnomedConcept } from '../../shared/s_expression_schemas.ts'
import db from '../db.ts'
import { snomed_inferred_canonical_name_and_category } from './snomed_inferred_canonical_name_and_category.ts'

export async function conceptDoesNotExist({ concept }: { concept: SnomedConcept }): Promise<boolean> {
  const found = await snomed_inferred_canonical_name_and_category.findOneOptional(db, concept)
  return !found
}
