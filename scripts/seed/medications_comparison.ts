import db from '../../db/db.ts'
import { snomed_concept_medicinal_product_brands } from '../../db/models/snomed_concept_medicinal_product_brands.ts'
import { seedDataFromJSONSouthAfrica } from '../../db/seed/defs/inventory_medication/south_africa.ts'
import { seedDataFromJSONZimbabwe } from '../../db/seed/defs/inventory_medication/zimbabwe.ts'
import compact from '../../util/compact.ts'
import entries from '../../util/entries.ts'
import { pMap } from '../../util/inParallel.ts'
import { printTsv } from '../../util/parseCsv.ts'

if (import.meta.main) {
  const country_medications = {
    ZW: await seedDataFromJSONZimbabwe(),
    ZA: await seedDataFromJSONSouthAfrica(),
  }

  const comparing: {
    country: 'ZA' | 'ZW'
    registration_no: string
    register_says: string
    detail: string
  }[] = []

  for (const [country, medications] of entries(country_medications)) {
    const comparing_country = compact(
      await pMap(medications, async ({ registration_no, register_says }) => {
        if (!register_says) return
        const brand = await snomed_concept_medicinal_product_brands.findOneOptional(db, {
          registration: {
            country,
            number: registration_no,
          },
        })
        if (!brand) return
        return {
          country,
          registration_no,
          register_says: register_says.replace(/\s+/g, ' ').trim(),
          detail: brand.detail,
        }
      }),
    )

    comparing.push(...comparing_country)
  }

  printTsv(comparing)
}
