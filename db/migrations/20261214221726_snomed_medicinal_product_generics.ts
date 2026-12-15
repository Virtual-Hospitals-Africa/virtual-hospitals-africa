import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'
import { createPointerTable } from '../createTable.ts'

export async function up(db: Kysely<DB>) {
  await createPointerTable(db, 'snomed_medicinal_product_generics', {
    references: 'snomed_concept',
    primary_key_type: 'bigint',
  }, (qb) => qb.addColumn('display', 'varchar(255)', (col) => col.notNull()))

  // One row per name a generic can be searched by: the name of an active ingredient, or the trade
  // name of a brand in the country it is available in
  await db.schema.createTable('snomed_medicinal_product_search_terms')
    .addColumn(
      'generic_id',
      'bigint',
      (col) => col.notNull().references('snomed_medicinal_product_generics.id').onDelete('cascade'),
    )
    .addColumn('term', 'text', (col) => col.notNull())
    .addColumn('kind', 'varchar(10)', (col) => col.notNull().check(sql`kind IN ('ingredient', 'brand')`))
    .addColumn('country', 'varchar(2)', (col) => col.references('countries.iso_3166_2').onDelete('cascade'))
    .addCheckConstraint('brand_terms_have_a_country', sql`(kind = 'brand') = (country IS NOT NULL)`)
    .execute()

  await sql`
    CREATE INDEX trgm_snomed_medicinal_product_search_terms_term
    ON snomed_medicinal_product_search_terms
    USING GIN (term gin_trgm_ops)
  `.execute(db)

  await db.schema.createIndex('idx_snomed_medicinal_product_search_terms_generic_id')
    .on('snomed_medicinal_product_search_terms')
    .column('generic_id')
    .execute()

  // To list the brands of each product found
  await db.schema.createIndex('idx_medications_snomed_concept_id')
    .on('medications')
    .column('snomed_concept_id')
    .execute()
}

export async function down(db: Kysely<DB>) {
  await db.schema.dropIndex('idx_medications_snomed_concept_id').execute()
  await db.schema.dropTable('snomed_medicinal_product_search_terms').execute()
  await db.schema.dropTable('snomed_medicinal_product_generics').execute()
}
