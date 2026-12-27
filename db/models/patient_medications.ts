import { assert } from 'std/assert/assert.ts'
import type { RenderedPatientMedication, TrxOrDbOrQueryCreator } from '../../types.ts'
import { jsonArrayFrom, jsonBuildNullableObject, jsonObjectFrom, literalString } from '../helpers.ts'
import { formatRecord } from '../../shared/patient_records.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { medicationLines } from '../../shared/medications.ts'
import { medicationInFull } from '../../shared/medication_in_full.ts'
import { withRegisteredStrengths } from '../../shared/medication_options.ts'
import compact from '../../util/compact.ts'
import { snomed_concept_medicinal_product_brands } from './snomed_concept_medicinal_product_brands.ts'
import { clinicalDrugOrElse, snomed_concept_medicinal_product_options } from './snomed_concept_medicinal_product_options.ts'
import { base } from './_base.ts'
import { patient_records } from './patient_records.ts'
import { patient_encounter_employees } from './patient_encounter_employees.ts'
import { asPartOfProcedureFields } from './patient_findings.ts'
import { scheduleLinksSelection, takenForSelection, takingMedicationFromRecord } from './patient_findings_taking_medication.ts'

export type PatientMedicationsSearch = {
  patient_id?: string
  patient_encounter_id?: string
  include_invalid?: boolean
  // Who is reading, so each medication says whether they recorded it
  health_worker_id: string
}

/*
  The medications on a patient's record, each read as the record it is (its attributes as they
  are, who recorded it and under which procedure) and as the (taking_medication ...) it was
  inserted as. A medication the patient told us they take is a finding. A prescribed medication
  will be a medication that is not, so patient_findings is joined, not required; until
  prescriptions are read, every medication is asserted to be a finding.
*/
export const patient_medications = base({
  top_level_table: 'patient_medications',
  baseQuery(trx: TrxOrDbOrQueryCreator, { health_worker_id, ...search }: PatientMedicationsSearch) {
    return patient_records.baseQuery(trx, search)
      .innerJoin('patient_medications', 'patient_medications.id', 'patient_records_aggregated.id')
      .innerJoin('patient_records', 'patient_records.id', 'patient_medications.id')
      .leftJoin('patient_findings', 'patient_findings.id', 'patient_medications.id')
      .leftJoin('patient_records_aggregated as procedures_aggregated', 'procedures_aggregated.id', 'patient_findings.procedure_id')
      .leftJoin('medications as manufactured', 'manufactured.id', 'patient_medications.medication_id')
      .select((eb) => [
        literalString('finding').$castTo<'finding'>().as('type'),
        'patient_findings.id as finding_id',
        'patient_findings.patient_encounter_employee_id',
        'patient_medications.medication_id',
        'patient_records.notes',
        scheduleLinksSelection(eb).as('schedule_links'),
        takenForSelection(eb).as('taken_for'),
        jsonObjectFrom(
          patient_encounter_employees.baseQuery(trx, {})
            .where('patient_encounter_employees.id', '=', eb.ref('patient_findings.patient_encounter_employee_id'))
            .select((eb_employee) => eb_employee('health_workers.id', '=', health_worker_id).as('is_me')),
        ).as('provider'),
        jsonBuildNullableObject(eb.ref('procedures_aggregated.id'), asPartOfProcedureFields(eb)).as('as_part_of_procedure'),
        // The clinical drugs it may be, and the brand it is, as snomed_concept_medicinal_product.detailsOf gives them
        jsonArrayFrom(
          snomed_concept_medicinal_product_options.baseQuery(trx, {
            snomed_concept: clinicalDrugOrElse(eb, 'manufactured.clinical_drug_id', 'patient_records_aggregated.specific_snomed_concept_id'),
          }),
        ).as('options'),
        // Only a medicinal product has any, as brands are recorded as being of one
        jsonArrayFrom(
          snomed_concept_medicinal_product_brands
            .baseQuery(trx, { medicinal_product_id: eb.ref('patient_records_aggregated.specific_snomed_concept_id'), without_clinical_drug: true })
            .where(eb.ref('manufactured.id'), 'is', null),
        ).as('brands_without_clinical_drug'),
        jsonObjectFrom(
          snomed_concept_medicinal_product_brands.baseQuery(trx, { all_countries: true })
            .where('medications.id', '=', eb.ref('manufactured.id').$notNull()),
        ).as('brand'),
      ])
      .orderBy('patient_records_aggregated.created_at', 'asc')
      .orderBy('patient_records_aggregated.id', 'asc')
  },
  formatResult(row): RenderedPatientMedication {
    const {
      finding_id,
      patient_encounter_employee_id,
      provider,
      as_part_of_procedure,
      medication_id,
      notes,
      schedule_links,
      taken_for,
      options,
      brands_without_clinical_drug,
      brand: brand_row,
      ...record
    } = row
    assert(
      finding_id && patient_encounter_employee_id && provider && as_part_of_procedure,
      'A medication that is not a finding, as a prescription will be, is not read yet',
    )
    const taking_medication = takingMedicationFromRecord({ ...record, notes }, { medication_id, schedule_links, taken_for })
    const brand = brand_row && snomed_concept_medicinal_product_brands.formatResult(brand_row)
    const in_full = medicationInFull(taking_medication.medication, {
      options: withRegisteredStrengths(
        options.map(snomed_concept_medicinal_product_options.formatResult),
        brands_without_clinical_drug.map(snomed_concept_medicinal_product_brands.formatResult),
      ),
      brand,
    })
    const lines = medicationLines(in_full, taking_medication.schedules)
    const formatted_record = formatRecord(record)
    // In one line, as the title of its popover, it reads as it does in a list
    const display = compact([lines.title, lines.detail]).join(' ')
    return {
      ...formatted_record,
      displays: { ...formatted_record.displays, finding: display, full: display },
      patient_encounter_employee_id,
      provider,
      as_part_of_procedure,
      score: null,
      taking_medication,
      s_expression: inverseSExpression(taking_medication),
      brand,
      taken_for_record_id: taken_for?.record_id ?? null,
      in_full,
      lines,
    }
  },
})
