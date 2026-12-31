import { Kysely, sql } from 'kysely'
import type { DB } from '../../db.d.ts'

// A patient thread's priority is their open encounter's, worked out from their triage records as they stand.
// It changes when a record is added or stops being valid (patient_records_still_valid), or an encounter opens
// or closes. Each of those tells the pages of everyone in a thread about the patient to show it afresh.
export async function up(db: Kysely<DB>) {
  await db.schema.createIndex('message_threads_patient_id_index')
    .on('message_threads')
    .column('patient_id')
    .execute()

  await sql`
    CREATE OR REPLACE FUNCTION notify_patient_threads_changed(changed_patient_id uuid)
    RETURNS void AS $$
    DECLARE
      employment_ids json;
    BEGIN
      SELECT json_agg(DISTINCT participants.row_id) INTO employment_ids
      FROM message_threads
      JOIN message_thread_participants AS participants ON participants.thread_id = message_threads.id
      WHERE message_threads.patient_id = changed_patient_id
        AND participants.table_name = 'employment';

      -- Most patients have no thread about them, and no one to tell
      IF employment_ids IS NOT NULL THEN
        PERFORM pg_notify('patient_threads_changed', json_build_object(
          'patient_id', changed_patient_id,
          'employment_ids', employment_ids
        )::text);
      END IF;
    END;
    $$ LANGUAGE plpgsql;
  `.execute(db)

  await sql`
    CREATE OR REPLACE FUNCTION notify_patient_threads_changed_by_record()
    RETURNS TRIGGER AS $$
    BEGIN
      PERFORM notify_patient_threads_changed(patient_records.patient_id)
      FROM patient_records
      WHERE patient_records.id = CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
      RETURN NULL;
    END;
    $$ LANGUAGE plpgsql;
  `.execute(db)

  await sql`
    CREATE TRIGGER patient_threads_changed_by_record_trigger
    AFTER INSERT OR DELETE ON patient_records_still_valid
    FOR EACH ROW
    EXECUTE FUNCTION notify_patient_threads_changed_by_record();
  `.execute(db)

  await sql`
    CREATE OR REPLACE FUNCTION notify_patient_threads_changed_by_encounter()
    RETURNS TRIGGER AS $$
    BEGIN
      PERFORM notify_patient_threads_changed(NEW.patient_id);
      RETURN NULL;
    END;
    $$ LANGUAGE plpgsql;
  `.execute(db)

  await sql`
    CREATE TRIGGER patient_threads_changed_by_encounter_trigger
    AFTER INSERT OR UPDATE OF closed_at ON patient_encounters
    FOR EACH ROW
    EXECUTE FUNCTION notify_patient_threads_changed_by_encounter();
  `.execute(db)
}

export async function down(db: Kysely<DB>) {
  await sql`DROP TRIGGER IF EXISTS patient_threads_changed_by_encounter_trigger ON patient_encounters`.execute(db)
  await sql`DROP FUNCTION IF EXISTS notify_patient_threads_changed_by_encounter`.execute(db)
  await sql`DROP TRIGGER IF EXISTS patient_threads_changed_by_record_trigger ON patient_records_still_valid`.execute(db)
  await sql`DROP FUNCTION IF EXISTS notify_patient_threads_changed_by_record`.execute(db)
  await sql`DROP FUNCTION IF EXISTS notify_patient_threads_changed`.execute(db)
  await db.schema.dropIndex('message_threads_patient_id_index').execute()
}
