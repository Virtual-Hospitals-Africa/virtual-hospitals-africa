import type { DB } from '../../db.d.ts'
import { Kysely, sql } from 'kysely'
import { createPointerTable, createStandardTable } from '../createTable.ts'

export async function up(db: Kysely<DB>) {
  await createStandardTable(
    db,
    'patient_records',
    (qb) =>
      qb.addColumn(
        'patient_id',
        'uuid',
        (col) => col.notNull().references('patients.id').onDelete('cascade'),
      )
        .addColumn(
          'patient_encounter_id',
          'uuid',
          (col) =>
            col.notNull().references('patient_encounters.id').onDelete(
              'cascade',
            ),
        )
        .addColumn(
          'root_snomed_concept_id',
          'bigint',
          (col) =>
            col.notNull().references('snomed_concept.id').onDelete(
              'cascade',
            ),
        )
        .addColumn(
          'specific_snomed_concept_id',
          'bigint',
          (col) =>
            col.notNull().references('snomed_concept.id').onDelete(
              'cascade',
            ),
        )
        .addColumn(
          'value_snomed_concept_id',
          'bigint',
          (col) =>
            col.references('snomed_concept.id').onDelete(
              'cascade',
            ),
        )
        .addColumn('notes', 'text'),
  )

  await createPointerTable(
    db,
    'patient_procedures',
    {
      references: 'patient_records',
      primary_key_type: 'uuid',
    },
    (qb) =>
      qb
        .addColumn(
          'employment_id',
          'uuid',
          (col) =>
            col.notNull().references('employment.id').onDelete(
              'cascade',
            ),
        ),
  )

  await createPointerTable(db, 'patient_findings', {
    references: 'patient_records',
    primary_key_type: 'uuid',
  }, (qb) =>
    qb
      .addColumn(
        'patient_encounter_employee_id',
        'uuid',
        (col) =>
          col.notNull().references('patient_encounter_employees.id').onDelete(
            'cascade',
          ),
      )
      .addColumn('procedure_id', 'uuid', (col) =>
        col.notNull().references('patient_procedures.id').onDelete(
          'cascade',
        )))

  // A medication the patient is taking or should be taking. The same id is also in
  // patient_findings when self-reported (the patient told us they are taking it) or, in future,
  // patient_evaluations (a clinician believes they should be taking it).
  // medication_id is the specific manufactured (brand) medication, when known.
  await createPointerTable(db, 'patient_medications', {
    references: 'patient_records',
    primary_key_type: 'uuid',
  }, (qb) => qb.addColumn('medication_id', 'uuid', (col) => col.references('medications.id').onDelete('cascade')))

  // How the patient takes a medication, in order: several when it changed, as with a tapering dose.
  // Each row keeps its dosage, frequency, duration and start together, so they stay paired.
  await db.schema.createTable('patient_medication_schedules')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('patient_medication_id', 'uuid', (col) => col.notNull().references('patient_medications.id').onDelete('cascade'))
    .addColumn('order', 'smallint', (col) => col.notNull())
    .addColumn('dosage', 'decimal', (col) => col.check(sql`dosage > 0`))
    .addColumn('dosage_units', 'text')
    .addColumn('frequency_snomed_concept_id', 'bigint', (col) => col.references('snomed_concept.id').onDelete('cascade'))
    .addColumn('duration', 'integer', (col) => col.check(sql`duration > 0`))
    .addColumn('duration_unit', 'text', (col) => col.check(sql`duration_unit in ('second', 'minute', 'hour', 'day', 'week', 'month', 'year')`))
    .addColumn('start_date', 'date')
    .addUniqueConstraint('patient_medication_schedule_order', ['patient_medication_id', 'order'])
    .addCheckConstraint('schedule_dosage_has_units', sql`(dosage is null) = (dosage_units is null)`)
    .addCheckConstraint('schedule_duration_has_unit', sql`(duration is null) = (duration_unit is null)`)
    .addCheckConstraint('schedule_says_something', sql`num_nonnulls(dosage, frequency_snomed_concept_id, duration, start_date) > 0`)
    .execute()

  // Measurements point at patient_records, not patient_findings, so that an attribute of a record
  // (e.g. the dosage of a medication) can be a measurement without itself being a finding.
  await createPointerTable(db, 'patient_measurements', {
    references: 'patient_records',
    primary_key_type: 'uuid',
  }, (qb) =>
    qb.addColumn('value', 'decimal', (col) => col.notNull())
      .addColumn('units', 'varchar(255)', (col) => col.notNull()))

  await createPointerTable(db, 'patient_chief_complaints', {
    references: 'patient_findings',
    primary_key_type: 'uuid',
  }, (qb) =>
    qb
      .addColumn('language_code', 'varchar(3)', (col) => col.notNull().references('languages.iso_639_2_b'))
      .addColumn('note', 'text', (col) => col.notNull()))

  await createPointerTable(db, 'patient_symptoms', {
    references: 'patient_findings',
    primary_key_type: 'uuid',
  }, (qb) =>
    qb
      .addColumn(
        'severity',
        'int4',
        (col) => col.notNull().check(sql`severity > 0 AND severity <= 10`),
      )
      .addColumn('start_date', 'date', (col) => col.notNull())
      .addColumn('end_date', 'date')
      .addColumn('notes', 'text')
      .addCheckConstraint(
        'symptom_starts_before_today',
        sql`
      start_date <= TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Johannesburg', 'YYYY-MM-DD')::date
    `,
      )
      .addCheckConstraint(
        'symptom_date_range',
        sql`
        end_date IS NULL OR (
          end_date >= start_date AND
          end_date <= TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'Africa/Johannesburg', 'YYYY-MM-DD')::date
        )
      `,
      ))

  await createPointerTable(db, 'patient_finding_media_images', {
    references: 'patient_records',
    primary_key_type: 'uuid',
  }, (qb) =>
    qb.addColumn(
      'finding_id',
      'uuid',
      (col) => col.notNull().references('patient_findings.id').onDelete('cascade'),
    )
      .addColumn(
        'media_image_id',
        'uuid',
        (col) => col.notNull().references('media_images.id').onDelete('cascade'),
      ))

  await createPointerTable(db, 'patient_finding_media_speeches', {
    references: 'patient_findings',
    primary_key_type: 'uuid',
  }, (qb) =>
    qb
      .addColumn(
        'finding_id',
        'uuid',
        (col) => col.notNull().references('patient_findings.id').onDelete('cascade'),
      )
      .addColumn(
        'media_speech_id',
        'uuid',
        (col) => col.notNull().references('media_speeches.id').onDelete('cascade'),
      ))

  await createPointerTable(
    db,
    'patient_evaluations',
    {
      references: 'patient_records',
      primary_key_type: 'uuid',
    },
    (qb) =>
      qb
        .addColumn(
          'employment_id',
          'uuid',
          (col) =>
            col.references('employment.id').onDelete(
              'cascade',
            ),
        )
        .addColumn('procedure_id', 'uuid', (col) =>
          col.references('patient_procedures.id').onDelete(
            'cascade',
          ))
        .addColumn(
          'by_system',
          'boolean',
          (col) => col.notNull(),
        )
        .addColumn('rule_id', 'varchar(255)', (col) => col.references('rules.id').onDelete('cascade'))
        // more such relations can be declared using patient_record_relations,
        // but evaluations are always made because of at least one other record
        .addColumn(
          'evaluates_record_id',
          'uuid',
          (col) => col.references('patient_records.id').onDelete('cascade'),
        )
        .addCheckConstraint(
          'evaluation_is_either_by_system_or_by_person',
          sql`(
            by_system or (employment_id is not null and procedure_id is not null)
          )`,
        )
        .addCheckConstraint(
          'by_system_is_rule',
          sql`(
            by_system = (rule_id is not null)
          )`,
        ),
  )

  await createPointerTable(
    db,
    'patient_record_relations',
    {
      references: 'patient_records',
      primary_key_type: 'uuid',
    },
    (qb) =>
      qb
        .addColumn(
          'source_id',
          'uuid',
          (col) =>
            col.notNull().references('patient_records.id').onDelete(
              'cascade',
            ),
        )
        .addColumn(
          'destination_id',
          'uuid',
          (col) =>
            col.notNull().references('patient_records.id').onDelete(
              'cascade',
            ),
        ),
  )

  await db.schema
    .createIndex('idx_patient_records_patient_id')
    .on('patient_records')
    .column('patient_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_records_patient_encounter_id')
    .on('patient_records')
    .column('patient_encounter_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_records_root_snomed_concept_id')
    .on('patient_records')
    .column('root_snomed_concept_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_records_specific_snomed_concept_id')
    .on('patient_records')
    .column('specific_snomed_concept_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_procedures_employment_id')
    .on('patient_procedures')
    .column('employment_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_findings_patient_encounter_employee_id')
    .on('patient_findings')
    .column('patient_encounter_employee_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_findings_procedure_id')
    .on('patient_findings')
    .column('procedure_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_chief_complaints_language_code')
    .on('patient_chief_complaints')
    .column('language_code')
    .execute()

  await db.schema
    .createIndex('idx_patient_finding_media_images_finding_id')
    .on('patient_finding_media_images')
    .column('finding_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_finding_media_images_media_image_id')
    .on('patient_finding_media_images')
    .column('media_image_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_finding_media_speeches_finding_id')
    .on('patient_finding_media_speeches')
    .column('finding_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_finding_media_speeches_media_speech_id')
    .on('patient_finding_media_speeches')
    .column('media_speech_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_evaluations_employment_id')
    .on('patient_evaluations')
    .column('employment_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_evaluations_procedure_id')
    .on('patient_evaluations')
    .column('procedure_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_evaluations_evaluates_record_id')
    .on('patient_evaluations')
    .column('evaluates_record_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_record_relations_source_id')
    .on('patient_record_relations')
    .column('source_id')
    .execute()

  await db.schema
    .createIndex('idx_patient_record_relations_destination_id')
    .on('patient_record_relations')
    .column('destination_id')
    .execute()
}

export async function down(db: Kysely<DB>) {
  await db.schema.dropTable('patient_record_relations').execute()
  await db.schema.dropTable('patient_evaluations').execute()
  await db.schema.dropTable('patient_finding_media_speeches').execute()
  await db.schema.dropTable('patient_finding_media_images').execute()
  await db.schema.dropTable('patient_symptoms').execute()
  await db.schema.dropTable('patient_measurements').execute()
  await db.schema.dropTable('patient_medication_schedules').execute()
  await db.schema.dropTable('patient_medications').execute()
  await db.schema.dropTable('patient_chief_complaints').execute()
  await db.schema.dropTable('patient_findings').execute()
  await db.schema.dropTable('patient_procedures').execute()
  await db.schema.dropTable('patient_records').execute()
}
