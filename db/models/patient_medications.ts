import { assert } from 'std/assert/assert.ts'
import type { RenderedPatientMedication, TrxOrDbOrQueryCreator } from '../../types.ts'
import { jsonArrayFrom, jsonBuildNullableObject, jsonObjectFrom, literalString } from '../helpers.ts'
import { formatRecord } from '../../shared/patient_records.ts'
import { inverseSExpression } from '../../shared/s_expression_inverse.ts'
import { medicationLines } from '../../shared/medications.ts'
import { AttributeGroup, medicationInFull } from '../../shared/medication_in_full.ts'
import { fillImplied } from '../../shared/medication_options.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { attribute } from '../../shared/s_expression_schemas.ts'
import { HAS_MANUFACTURED_DOSE_FORM } from '../../shared/snomed_concepts.ts'
import { PredefinedAttributeGroup, snomed_predefined_attributes } from './snomed_predefined_attributes.ts'
import { snomed_concept_medicinal_product_options } from './snomed_concept_medicinal_product_options.ts'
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
      .leftJoin('medications', 'medications.id', 'patient_medications.medication_id')
      // The dose form says the basic form and route of a clinical drug, or the route of a medicinal product form
      .leftJoin(
        'snomed_relationship as manufactured_dose_form',
        (join) =>
          join.onRef('manufactured_dose_form.source_id', '=', 'patient_records_aggregated.specific_snomed_concept_id')
            .on('manufactured_dose_form.type_id', '=', HAS_MANUFACTURED_DOSE_FORM.id)
            .on('manufactured_dose_form.active', '=', true),
      )
      .select((eb) => [
        literalString('finding').$castTo<'finding'>().as('type'),
        'patient_findings.id as finding_id',
        'patient_findings.patient_encounter_employee_id',
        'patient_medications.medication_id',
        'medications.trade_name as brand_name',
        'patient_records.notes',
        scheduleLinksSelection(eb).as('schedule_links'),
        takenForSelection(eb).as('taken_for'),
        jsonObjectFrom(
          patient_encounter_employees.baseQuery(trx, {})
            .where('patient_encounter_employees.id', '=', eb.ref('patient_findings.patient_encounter_employee_id'))
            .select((eb_employee) => eb_employee('health_workers.id', '=', health_worker_id).as('is_me')),
        ).as('provider'),
        jsonBuildNullableObject(eb.ref('procedures_aggregated.id'), asPartOfProcedureFields(eb)).as('as_part_of_procedure'),
        jsonArrayFrom(
          snomed_predefined_attributes.baseQuery(trx, { snomed_concept: eb.ref('patient_records_aggregated.specific_snomed_concept_id') }),
        ).as('predefined_attributes'),
        // Without a manufactured dose form there is no id to match, so no groups
        jsonArrayFrom(
          snomed_predefined_attributes.baseQuery(trx, { snomed_concept: eb.ref('manufactured_dose_form.destination_id').$notNull() }),
        ).as('dose_form_attributes'),
        // What a less specific medication may be. A clinical drug's own attributes already say what it is.
        jsonArrayFrom(
          snomed_concept_medicinal_product_options
            .baseQuery(trx, { snomed_concept: eb.ref('patient_records_aggregated.specific_snomed_concept_id') })
            .where(eb('patient_records_aggregated.specific_snomed_concept_category', '!=', 'clinical drug')),
        ).as('options'),
      ])
      .orderBy('patient_records_aggregated.created_at', 'asc')
      .orderBy('patient_records_aggregated.id', 'asc')
  },
  formatResult(row): RenderedPatientMedication {
    console.log({ row })
    const {
      finding_id,
      patient_encounter_employee_id,
      provider,
      as_part_of_procedure,
      medication_id,
      brand_name,
      notes,
      schedule_links,
      taken_for,
      predefined_attributes,
      dose_form_attributes,
      options,
      ...record
    } = row
    assert(
      finding_id && patient_encounter_employee_id && provider && as_part_of_procedure,
      'A medication that is not a finding, as a prescription will be, is not read yet',
    )
    const taking_medication = takingMedicationFromRecord({ ...record, notes }, { medication_id, schedule_links, taken_for })
    // A dose form is in one relationship group, and a concept has at most one manufactured dose form
    assert(dose_form_attributes.length <= 1, 'A dose form has one relationship group')
    const medication = fillImplied(taking_medication.medication, options.map(snomed_concept_medicinal_product_options.formatResult))
    const in_full = medicationInFull(medication, {
      concept: predefined_attributes.map(asAttributeGroup),
      dose_form: dose_form_attributes.length ? asAttributeGroup(dose_form_attributes[0]) : null,
    }, brand_name)
    return {
      ...formatRecord(record),
      patient_encounter_employee_id,
      provider,
      as_part_of_procedure,
      score: null,
      taking_medication,
      s_expression: inverseSExpression(taking_medication),
      brand_name,
      taken_for_record_id: taken_for?.record_id ?? null,
      in_full,
      lines: medicationLines(in_full, taking_medication.schedules),
    }
  },
})

function asAttributeGroup({ relationship_group, s_expressions }: PredefinedAttributeGroup): AttributeGroup {
  return { relationship_group, attributes: s_expressions.map((s_expression) => parseWithSchema(s_expression, attribute)) }
}
