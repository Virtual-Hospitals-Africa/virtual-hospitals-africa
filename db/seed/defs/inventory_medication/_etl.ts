import { TrxOrDb } from '../../../../types.ts'
import { snomed_concept_medicinal_product_brands } from '../../../models/snomed_concept_medicinal_product_brands.ts'
import { insertMedications } from './insert.ts'
import { leftOutTsv, withoutAnimalMedicines, withoutLikelyMistypes, withoutSharedRegistrationNumbers, withoutUnknownStrengths } from './left_out.ts'
import { performLookups } from './lookup.ts'
import { seedDataFromJSONSouthAfrica } from './south_africa.ts'
import { seedDataFromJSONZimbabwe } from './zimbabwe.ts'

export async function addMedicationSeedDataFromJSON(trx: TrxOrDb) {
  console.log('Parsing Zimbabwe medications...')
  const zw_medications = await seedDataFromJSONZimbabwe()
  console.log(`  Parsed ${zw_medications.length} Zimbabwe medications`)

  console.log('Parsing South Africa medications...')
  const za_medications = await seedDataFromJSONSouthAfrica()
  console.log(`  Parsed ${za_medications.length} South Africa medications`)

  const { with_own_number, sharing_a_number } = withoutSharedRegistrationNumbers([...zw_medications, ...za_medications])
  const { for_people, for_animals, possibly_for_animals } = withoutAnimalMedicines(with_own_number)
  const { as_meant, likely_mistyped } = withoutLikelyMistypes(for_people)
  const looked_up = await performLookups(trx, as_meant, { write_failure_files: true })
  const { with_strengths, without_strengths } = withoutUnknownStrengths(looked_up)
  console.log(
    `  Left out ${sharing_a_number.length} sharing a registration number, ${for_animals.length} medicines for animals, ${likely_mistyped.length} likely mistyped and ${without_strengths.length} without strengths`,
  )

  Deno.writeTextFileSync(
    './db/resources/13_inventory_medication_left_out.tsv',
    leftOutTsv([...sharing_a_number, ...for_animals, ...likely_mistyped, ...without_strengths]),
  )
  Deno.writeTextFileSync('./db/resources/13_inventory_medication_possibly_for_animals.tsv', leftOutTsv(possibly_for_animals))

  await insertMedications(trx, with_strengths)

  for (const zw of zw_medications) {
    const x = await snomed_concept_medicinal_product_brands.findOneOptional(trx, {
      registration: {
        country: 'ZW',
        number: zw.registration_no
      }
    })
  }
}
