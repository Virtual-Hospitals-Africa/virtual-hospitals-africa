import { Expression, RawBuilder, sql } from 'kysely'
import { assert } from 'std/assert/assert.ts'
import type { TrxOrDbOrQueryCreator } from '../../types.ts'
import generateUUID from '../../util/uuid.ts'
import compact from '../../util/compact.ts'
import { asText, jsonArrayFrom, jsonBuildNullableObject, jsonObjectFrom } from '../helpers.ts'
import {
  ATTRIBUTE,
  DATE_TREATMENT_STARTED,
  DOSAGE,
  DUE_TO,
  DURATION,
  EVENT,
  FREQUENCY,
  HAS_MANUFACTURED_DOSE_FORM,
  HAS_STRENGTH,
  ROUTE_OF_ADMINISTRATION,
  TAKING_MEDICATION,
} from '../../shared/snomed_concepts.ts'
import { Lang, MedicationMeasurement, SnomedConcept, TakingMedicationSchedule } from '../../shared/s_expression_schemas.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { PRESCRIPTION_FREQUENCY_CONCEPTS } from '../../shared/prescription.ts'
import { asMedicationCategory, MedicationDisplay, medicationDisplay, MedicationScheduleRow, scheduleFromRow } from '../../shared/medications.ts'
import { buildExpression } from './s_expression.ts'
import type { AttributeToInsert, FindingToInsert } from './patient_findings.ts'
import { base } from './_base.ts'
import { patient_records } from './patient_records.ts'


export const patient_medications = base({
  top_level_table: 'patient_medications',
  baseQuery(
    trx: TrxOrDbOrQueryCreator,
    opts: TakingMedicationSearch,
  ) {
    return patient_records.baseQuery(trx, opts)
      .innerJoin('patient_medications', 'patient_medications.id', 'patient_records_aggregated.id')
      .leftJoin('patient_findings', 'patient_findings.id', 'patient_medications.id', 'patient_medications.id')
      .leftJoin('medications', 'medications.id', 'patient_medications.medication_id')
      .select((eb) => [
        'medications.trade_name as brand_name',
        'patient_records.notes',
      ])
      
  },
  formatResult: (result) => {

  }
})