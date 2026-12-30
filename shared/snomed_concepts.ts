import { SnomedCategory } from '../db.d.ts'
import { SnomedConcept } from '../types.ts'

type Def = {
  id: string
  name: string
  category: SnomedCategory
}

export function asConceptSExpression(def: Pick<Def, 'name' | 'category'>) {
  return `(snomed_concept "${def.name}" "${def.category}")`
}

export function asConcept(def: Def): SnomedConcept {
  return {
    ...def,
    snomed_concept_id: def.id,
    s_expression: asConceptSExpression(def),
  }
}

export const YES_QUALIFIER = asConcept({
  id: '373066001',
  name: 'Yes',
  category: 'qualifier value' as const,
})
export const NO_QUALIFIER = asConcept({
  id: '373067005',
  name: 'No',
  category: 'qualifier value' as const,
})
export const UNKNOWN_QUALIFIER = asConcept({
  id: '261665006',
  name: 'Unknown',
  category: 'qualifier value' as const,
})
export const NO_KNOWN_QUALIFIER = asConcept({
  id: '1381510001',
  name: 'No known',
  category: 'qualifier value' as const,
})
export const ACTIVE_QUALIFIER = asConcept({
  id: '55561003',
  name: 'Active',
  category: 'qualifier value' as const,
})
export const STATUS_ATTRIBUTE = asConcept({
  id: '263490005',
  name: 'Status',
  category: 'attribute' as const,
})
export const SELF_REPORTED_QUALIFIER = asConcept({
  id: '1156040003',
  name: 'Self reported',
  category: 'qualifier value' as const,
})
export const CLINICAL_FINDING = asConcept({
  id: '404684003',
  name: 'Clinical finding',
  category: 'finding' as const,
})
export const ATTRIBUTE = asConcept({
  id: '246061005',
  name: 'Attribute',
  category: 'attribute' as const,
})
export const CHIEF_COMPLAINT = asConcept({
  id: '1269489004',
  name: 'Chief complaint',
  category: 'observable entity' as const,
})
export const QUALIFIER_VALUE = asConcept({
  id: '362981000',
  name: 'Qualifier value',
  category: 'qualifier value' as const,
})
export const RELATIONSHIP = asConcept({
  id: '263498003',
  name: 'Relationship',
  category: 'attribute' as const,
})
export const EVALUATION_ACTION = asConcept({
  id: '129265001',
  name: 'Evaluation - action',
  category: 'qualifier value' as const,
})
export const EVENT = asConcept({
  id: '272379006',
  name: 'Event',
  category: 'event' as const,
})
export const PROCEDURE = asConcept({
  id: '71388002',
  name: 'Procedure',
  category: 'procedure' as const,
})
export const ACTION_STATUS = asConcept({
  id: '385641008',
  name: 'Action status',
  category: 'attribute' as const,
})
export const TO_BE_DONE = asConcept({
  id: '385643006',
  name: 'To be done',
  category: 'qualifier value' as const,
})
export const DUE_TO = asConcept({
  id: '42752001',
  name: 'Due to',
  category: 'attribute' as const,
})
export const DIAGNOSIS = asConcept({
  id: '439401001',
  name: 'Diagnosis',
  category: 'observable entity' as const,
})
export const TRANSFER_OF_CARE_PROCEDURE = asConcept({
  id: '308292007',
  name: 'Transfer of care',
  category: 'procedure' as const,
})
export const PATIENT_TRANSFER_PROCEDURE = asConcept({
  id: '107724000',
  name: 'Patient transfer',
  category: 'procedure' as const,
})
export const ALTERED = asConcept({
  id: '18307000',
  name: 'Altered',
  category: 'qualifier value' as const,
})
export const ENTERED_IN_ERROR = asConcept({
  id: '723510000',
  name: 'Entered in error',
  category: 'qualifier value' as const,
})
export const TRIAGE_PROCEDURE = asConcept({
  id: '225390008',
  name: 'Triage',
  category: 'procedure' as const,
})
export const TAKING_PATIENT_VITAL_SIGNS = asConcept({
  id: '61746007',
  name: 'Taking patient vital signs',
  category: 'procedure' as const,
})
export const SEVERITY_SCORE = asConcept({
  id: '278305009',
  name: 'Severity score',
  category: 'qualifier value' as const,
})
export const EVALUATION_FOR_SIGNS_AND_SYMPTOMS_OF_PHYSICAL_HEALTH_PROBLEMS = asConcept({
  id: '409060008',
  name: 'Evaluation for signs and symptoms of physical health problems',
  category: 'procedure' as const,
})
export const AUDIO_RECORDING_OF_SUBJECT_INTERVIEW = asConcept({
  id: '431315003',
  name: 'Audio recording of subject interview',
  category: 'procedure' as const,
})
export const PRIORITY = asConcept({
  id: '260870009',
  name: 'Priority',
  category: 'attribute' as const,
})
export const PATIENT_FAMILY_HISTORY_TAKING = asConcept({
  id: '410551005',
  name: 'Family history taking',
  category: 'procedure' as const,
})
export const FAMILY_HISTORY_WITH_EXPLICIT_CONTEXT = asConcept({
  id: '57177007',
  name: 'Family history with explicit context',
  category: 'situation' as const,
})
// Anchors for the patient history drawer categories. Each is used to select
// findings whose specific concept is subsumed by (a descendant of) the anchor.
export const HISTORY_OF_SURGERY = asConcept({
  id: '161615003',
  name: 'History of surgery',
  category: 'situation' as const,
})
export const HISTORY_OF_DRUG_THERAPY = asConcept({
  id: '438553004',
  name: 'History of drug therapy',
  category: 'situation' as const,
})
export const HEALTH_RELATED_BEHAVIOR_FINDING = asConcept({
  id: '365949003',
  name: 'Health-related behavior finding',
  category: 'finding' as const,
})
export const MEASUREMENT_FINDING = asConcept({
  id: '118245000',
  name: 'Measurement finding',
  category: 'finding' as const,
})
export const NATIONAL_EARLY_WARNING_SCORE = asConcept({
  id: '1287358002',
  name: 'National Early Warning Score',
  category: 'assessment scale' as const,
})
export const SOUTH_AFRICA = asConcept({
  id: '223549008',
  name: 'South Africa',
  category: 'geographic location' as const,
})
export const REFERENCE_DOCUMENTATION = asConcept({
  id: '308910008',
  name: 'Reference documentation',
  category: 'qualifier value' as const,
})
export const MEASUREMENT_PROCEDURE = asConcept({
  id: '122869004',
  name: 'Measurement procedure',
  category: 'procedure' as const,
})
export const BODY_HEIGHT = asConcept({
  id: '1153637007',
  name: 'Body height',
  category: 'observable entity' as const,
})
export const BODY_WEIGHT = asConcept({
  id: '27113001',
  name: 'Body weight',
  category: 'observable entity' as const,
})
export const BODY_TEMPERATURE = asConcept({
  id: '386725007',
  name: 'Body temperature',
  category: 'observable entity' as const,
})
export const SYSTOLIC_BLOOD_PRESSURE = asConcept({
  id: '271649006',
  name: 'Systolic blood pressure',
  category: 'observable entity' as const,
})
export const DIASTOLIC_BLOOD_PRESSURE = asConcept({
  id: '271650006',
  name: 'Diastolic blood pressure',
  category: 'observable entity' as const,
})
export const HEMOGLOBIN_SATURATION_WITH_OXYGEN = asConcept({
  id: '103228002',
  name: 'Hemoglobin saturation with oxygen',
  category: 'observable entity' as const,
})
export const BLOOD_GLUCOSE_STATUS = asConcept({
  id: '405176005',
  name: 'Blood glucose status',
  category: 'observable entity' as const,
})
export const PULSE_FUNCTION = asConcept({
  id: '8499008',
  name: 'Pulse, function',
  category: 'observable entity' as const,
})
export const RESPIRATORY_RATE = asConcept({
  id: '86290005',
  name: 'Respiratory rate',
  category: 'observable entity' as const,
})
export const MID_UPPER_ARM_CIRCUMFERENCE = asConcept({
  id: '284473002',
  name: 'Mid upper arm circumference',
  category: 'observable entity' as const,
})
export const TRICEPS_SKIN_FOLD_THICKNESS = asConcept({
  id: '301851003',
  name: 'Triceps skin fold thickness',
  category: 'observable entity' as const,
})
export const HEAD_CIRCUMFERENCE = asConcept({
  id: '363812007',
  name: 'Head circumference',
  category: 'observable entity' as const,
})
export const ASSESSMENT_OF_MOBILITY = asConcept({
  id: '430481008',
  name: 'Assessment of mobility',
  category: 'procedure' as const,
})
export const ALERT_CONFUSION_VOICE_PAIN_UNRESPONSIVE_SCALE_SCORE = asConcept({
  id: '1104441000000107',
  name: 'Alert Confusion Voice Pain Unresponsive scale score',
  category: 'observable entity' as const,
})
export const TRAUMA_SCORE = asConcept({
  id: '273884004',
  name: 'Trauma score',
  category: 'assessment scale' as const,
})
export const MEAN_BLOOD_PRESSURE = asConcept({
  id: '6797001',
  name: 'Mean blood pressure',
  category: 'observable entity' as const,
})
export const BLOOD_PRESSURE = asConcept({
  id: '75367002',
  name: 'Blood pressure',
  category: 'observable entity' as const,
})
export const NO_TRAUMATIC_INJURY = asConcept({
  id: '1149217004',
  name: 'No traumatic injury',
  category: 'situation' as const,
})
export const MENTALLY_ALERT = asConcept({
  id: '248234008',
  name: 'Mentally alert',
  category: 'finding' as const,
})
export const ABLE_TO_WALK = asConcept({
  id: '282144007',
  name: 'Able to walk',
  category: 'finding' as const,
})
export const UNABLE_TO_WALK = asConcept({
  id: '282145008',
  name: 'Unable to walk',
  category: 'finding' as const,
})
export const CLOUDED_CONSCIOUSNESS = asConcept({
  id: '40917007',
  name: 'Clouded consciousness',
  category: 'finding' as const,
})
export const TRAUMATIC_INJURY = asConcept({
  id: '417746004',
  name: 'Traumatic injury',
  category: 'disorder' as const,
})
export const UNRESPONSIVE = asConcept({
  id: '422768004',
  name: 'Unresponsive',
  category: 'finding' as const,
})
export const RESPONDS_TO_PAIN = asConcept({
  id: '450847001',
  name: 'Responds to pain',
  category: 'finding' as const,
})
export const DIFFICULTY_WALKING = asConcept({
  id: '719232003',
  name: 'Difficulty walking',
  category: 'finding' as const,
})
export const IMPAIRMENT_OF_MENTAL_ALERTNESS = asConcept({
  id: '704426000',
  name: 'Impairment of mental alertness',
  category: 'finding' as const,
})
export const PREGNANCY = asConcept({
  id: '77386006',
  name: 'Pregnancy',
  category: 'finding' as const,
})
export const DIABETES_MELLITUS = asConcept({
  id: '73211009',
  name: 'Diabetes mellitus',
  category: 'disorder' as const,
})
export const TUBERCULOSIS = asConcept({
  id: '56717001',
  name: 'Tuberculosis',
  category: 'disorder' as const,
})
export const HUMAN_IMMUNODEFICIENCY_VIRUS_INFECTION = asConcept({
  id: '86406008',
  name: 'Human immunodeficiency virus infection',
  category: 'disorder' as const,
})
export const ASTHMA = asConcept({
  id: '195967001',
  name: 'Asthma',
  category: 'disorder' as const,
})
export const CHRONIC_OBSTRUCTIVE_PULMONARY_DISEASE = asConcept({
  id: '13645005',
  name: 'Chronic obstructive pulmonary disease',
  category: 'disorder' as const,
})
export const DISEASE_CAUSED_BY_SEVERE_ACUTE_RESPIRATORY_SYNDROME_CORONAVIRUS_2 = asConcept({
  id: '840539006',
  name: 'Disease caused by severe acute respiratory syndrome coronavirus 2',
  category: 'disorder' as const,
})
export const HEART_DISEASE = asConcept({
  id: '56265001',
  name: 'Heart disease',
  category: 'disorder' as const,
})
export const MENTAL_DISORDER = asConcept({
  id: '74732009',
  name: 'Mental disorder',
  category: 'disorder' as const,
})
export const EPILEPSY = asConcept({
  id: '84757009',
  name: 'Epilepsy',
  category: 'disorder' as const,
})
export const ARTHRITIS = asConcept({
  id: '3723001',
  name: 'Arthritis',
  category: 'disorder' as const,
})
export const MALIGNANT_NEOPLASTIC_DISEASE = asConcept({
  id: '363346000',
  name: 'Malignant neoplastic disease',
  category: 'disorder' as const,
})
export const PATIENT_REGISTRATION = asConcept({
  id: '184047000',
  name: 'Patient registration',
  category: 'procedure' as const,
})
export const TRIAGE = asConcept({
  id: '225390008',
  name: 'Triage',
  category: 'procedure' as const,
})
export const REFERRAL_TO_ACCIDENT_AND_EMERGENCY_SERVICE = asConcept({
  id: '306104004',
  name: 'Referral to accident and emergency service',
  category: 'procedure' as const,
})
export const STABILIZATION = asConcept({
  id: '115979005',
  name: 'Stabilization',
  category: 'procedure' as const,
})
export const ENCOUNTER_FOR_PROBLEM = asConcept({
  id: '185347001',
  name: 'Encounter for problem',
  category: 'procedure' as const,
})
export const PRENATAL_EXAMINATION_AND_CARE_OF_MOTHER = asConcept({
  id: '18114009',
  name: 'Prenatal examination and care of mother',
  category: 'procedure' as const,
})
export const DISPENSING_MEDICATION = asConcept({
  id: '373784005',
  name: 'Dispensing medication',
  category: 'procedure' as const,
})
export const EVALUATION_OF_CARE_PLAN = asConcept({
  id: '712744002',
  name: 'Evaluation of care plan',
  category: 'procedure' as const,
})
export const EMERGENCY_EXAMINATION_FOR_TRIAGE = asConcept({
  id: '245581009',
  name: 'Emergency examination for triage',
  category: 'procedure' as const,
})
export const HISTORY_TAKING_LIMITED = asConcept({
  id: '203421005',
  name: 'History taking, limited',
  category: 'procedure' as const,
})
export const BODY_MEASUREMENT = asConcept({
  id: '54709006',
  name: 'Body measurement',
  category: 'procedure' as const,
})
export const TAKING_PATIENT_VITAL_SIGNS_ASSESSMENT = asConcept({
  id: '410188000',
  name: 'Taking patient vital signs assessment',
  category: 'procedure' as const,
})
export const CONSULTATION = asConcept({
  id: '11429006',
  name: 'Consultation',
  category: 'procedure' as const,
})
export const DIAGNOSTIC_ASSESSMENT = asConcept({
  id: '165197003',
  name: 'Diagnostic assessment',
  category: 'procedure' as const,
})
export const EVALUATION_PROCEDURE = asConcept({
  id: '386053000',
  name: 'Evaluation procedure',
  category: 'procedure' as const,
})
export const OXYGEN_THERAPY = asConcept({
  id: '57485005',
  name: 'Oxygen therapy',
  category: 'procedure' as const,
})
export const TELEMEDICINE_CONSULTATION_WITH_PATIENT = asConcept({
  id: '448337001',
  name: 'Telemedicine consultation with patient',
  category: 'procedure' as const,
})
export const DEFINITE = asConcept({
  id: '255545003',
  name: 'Definite',
  category: 'qualifier value' as const,
})
export const PROBABLE_DIAGNOSIS_CONTEXTUAL_QUALIFIER = asConcept({
  id: '2931005',
  name: 'Probable diagnosis (contextual qualifier)',
  category: 'qualifier value' as const,
})
export const EQUIVOCAL = asConcept({
  id: '42425007',
  name: 'Equivocal',
  category: 'qualifier value' as const,
})
export const POSSIBLE_DIAGNOSIS_CONTEXTUAL_QUALIFIER = asConcept({
  id: '60022001',
  name: 'Possible diagnosis (contextual qualifier)',
  category: 'qualifier value' as const,
})
export const SUDDEN_ONSET = asConcept({
  id: '385315009',
  name: 'Sudden onset',
  category: 'qualifier value' as const,
})
export const IMPROBABLE_DIAGNOSIS_CONTEXTUAL_QUALIFIER = asConcept({
  id: '385434005',
  name: 'Improbable diagnosis (contextual qualifier)',
  category: 'qualifier value' as const,
})
export const EVIDENCE_OF_CONTEXTUAL_QUALIFIER = asConcept({
  id: '18669006',
  name: 'Evidence of (contextual qualifier)',
  category: 'qualifier value' as const,
})
export const CAUSATIVE_AGENT = asConcept({
  id: '246075003',
  name: 'Causative agent',
  category: 'attribute' as const,
})
export const ALLERGIC_CONDITION = asConcept({
  id: '473011001',
  name: 'Allergic condition',
  category: 'finding' as const,
})
export const DONE = asConcept({
  id: '385658003',
  name: 'Done',
  category: 'qualifier value' as const,
})
export const STRUCTURE_OF_VISUAL_SYSTEM = asConcept({
  id: '49549006',
  name: 'Structure of visual system',
  category: 'body structure' as const,
})
export const HAS_ACTIVE_INGREDIENT = asConcept({
  id: '127489000',
  name: 'Has active ingredient',
  category: 'attribute' as const,
})
export const IS_MODIFICATION_OF = asConcept({
  id: '738774007',
  name: 'Is modification of',
  category: 'attribute' as const,
})
export const IS_A = asConcept({
  id: '116680003',
  name: 'Is a',
  category: 'attribute' as const,
})
export const ALLERGIC_DISPOSITION = asConcept({
  id: '609328004',
  name: 'Allergic disposition',
  category: 'finding' as const,
})
export const FULLY_SPECIFIED_NAME = asConcept({
  id: '900000000000003001',
  name: 'Fully specified name',
  category: 'core metadata concept' as const,
})
export const PRODUCT_CONTAINING_PRECISELY_NALBUPHINE_HYDROCHLORIDE_10_MILLIGRAM_1_MILLILITER_CONVENTIONAL_RELEASE_SOLUTION_FOR_INJECTION = asConcept({
  id: '782009002',
  name: 'Product containing precisely nalbuphine hydrochloride 10 milligram/1 milliliter conventional release solution for injection',
  category: 'clinical drug' as const,
})
export const HAS_PRECISE_ACTIVE_INGREDIENT = asConcept({
  id: '762949000',
  name: 'Has precise active ingredient',
  category: 'attribute' as const,
})
export const HAS_BASIS_OF_STRENGTH_SUBSTANCE = asConcept({
  id: '732943007',
  name: 'Has basis of strength substance',
  category: 'attribute' as const,
})
export const HAS_CONCENTRATION_STRENGTH_NUMERATOR_VALUE = asConcept({
  id: '1142138002',
  name: 'Has concentration strength numerator value',
  category: 'attribute' as const,
})
export const HAS_CONCENTRATION_STRENGTH_NUMERATOR_UNIT = asConcept({
  id: '733725009',
  name: 'Has concentration strength numerator unit',
  category: 'attribute' as const,
})
export const HAS_CONCENTRATION_STRENGTH_DENOMINATOR_VALUE = asConcept({
  id: '1142137007',
  name: 'Has concentration strength denominator value',
  category: 'attribute' as const,
})
export const HAS_CONCENTRATION_STRENGTH_DENOMINATOR_UNIT = asConcept({
  id: '733722007',
  name: 'Has concentration strength denominator unit',
  category: 'attribute' as const,
})
export const MILLILITER = asConcept({
  id: '258773002',
  name: 'Milliliter',
  category: 'qualifier value' as const,
})
export const MILLIGRAM = asConcept({
  id: '258684004',
  name: 'milligram',
  category: 'qualifier value' as const,
})
export const GRAM = asConcept({
  id: '258682000',
  name: 'gram',
  category: 'qualifier value' as const,
})
export const LITER = asConcept({
  id: '258770004',
  name: 'Liter',
  category: 'qualifier value' as const,
})
export const MICROGRAM = asConcept({
  id: '258685003',
  name: 'microgram',
  category: 'qualifier value' as const,
})
export const INTERNATIONAL_UNIT = asConcept({
  id: '258997004',
  name: 'international unit',
  category: 'qualifier value' as const,
})
export const COUNT_OF_BASE_OF_ACTIVE_INGREDIENT = asConcept({
  id: '1142139005',
  name: 'Count of base of active ingredient',
  category: 'attribute' as const,
})
export const HAS_MANUFACTURED_DOSE_FORM = asConcept({
  id: '411116001',
  name: 'Has manufactured dose form',
  category: 'attribute' as const,
})
export const REFERRAL_PLACED = asConcept({
  id: '439980006',
  name: 'Referral placed',
  category: 'situation' as const,
})
export const HANDOFF_COMMUNICATION = asConcept({
  id: '432138007',
  name: 'Handoff communication',
  category: 'procedure' as const,
})
export const FINDING_SITE = asConcept({
  id: '363698007',
  name: 'Finding site',
  category: 'attribute' as const,
})
export const PATIENT_MANAGEMENT_PROCEDURE = asConcept({
  id: '363259005',
  name: 'Patient management procedure',
  category: 'procedure' as const,
})
export const TRIAGE_INDEX = asConcept({
  id: '273887006',
  name: 'Triage index',
  category: 'assessment scale' as const,
})
export const CHRONIC = asConcept({
  id: '90734009',
  name: 'Chronic',
  category: 'qualifier value' as const,
})
export const CLINICAL_COURSE = asConcept({
  id: '263502005',
  name: 'Clinical course',
  category: 'attribute' as const,
})
export const FINDING_CONTEXT = asConcept({
  id: '408729009',
  name: 'Finding context',
  category: 'attribute' as const,
})
export const KNOWN_ABSENT = asConcept({
  id: '410516002',
  name: 'Known absent',
  category: 'qualifier value' as const,
})
export const PATIENT_CONDITION_RESOLVED = asConcept({
  id: '370996005',
  name: 'Patient condition resolved',
  category: 'finding' as const,
})
export const ASSOCIATED_FINDING = asConcept({
  id: '246090004',
  name: 'Associated finding',
  category: 'attribute' as const,
})
export const TIME_OF_ONSET = asConcept({
  id: '263501003',
  name: 'Time of onset',
  category: 'observable entity' as const,
})
export const RESOLVED = asConcept({
  id: '723506003',
  name: 'Resolved',
  category: 'qualifier value' as const,
})
export const REFERRAL_TO_PERSON = asConcept({
  id: '307837007',
  name: 'Referral to person',
  category: 'procedure' as const,
})
export const CHART_EVALUATION_BY_HEALTHCARE_PROFESSIONAL = asConcept({
  id: '107728002',
  name: 'Chart evaluation by healthcare professional',
  category: 'procedure' as const,
})
export const EXPECTANT_MANAGEMENT = asConcept({
  id: '438758006',
  name: 'Expectant management',
  category: 'procedure' as const,
})
export const PEPTIC_ULCER = asConcept({
  id: '13200003',
  name: 'Peptic ulcer',
  category: 'disorder' as const,
})
export const ADMINISTRATIVE_PROCEDURE = asConcept({
  id: '14734007',
  name: 'Administrative procedure',
  category: 'procedure' as const,
})
export const PAIN_LEVEL = asConcept({
  id: '405161002',
  name: 'Pain level',
  category: 'observable entity' as const,
})
export const NO_PAIN = asConcept({
  id: '81765008',
  name: 'No pain',
  category: 'situation' as const,
})
export const MILD_PAIN = asConcept({
  id: '40196000',
  name: 'Mild pain',
  category: 'finding' as const,
})
export const MODERATE_PAIN = asConcept({
  id: '50415004',
  name: 'Moderate pain',
  category: 'finding' as const,
})
export const SEVERE_PAIN = asConcept({
  id: '76948002',
  name: 'Severe pain',
  category: 'finding' as const,
})
export const BODY_MASS_INDEX = asConcept({
  id: '60621009',
  name: 'Body mass index',
  category: 'observable entity' as const,
})
export const OBSOLETE = asConcept({
  id: '41228009',
  name: 'Obsolete',
  category: 'qualifier value' as const,
})
export const TAKING_MEDICATION = asConcept({
  id: '129019007',
  name: 'Taking medication',
  category: 'observable entity' as const,
})
export const ROUTE_OF_ADMINISTRATION = asConcept({
  id: '410675002',
  name: 'Route of administration',
  category: 'attribute' as const,
})
export const DOSAGE = asConcept({
  id: '260911001',
  name: 'Dosage',
  category: 'attribute' as const,
})
export const FREQUENCY = asConcept({
  id: '260864003',
  name: 'Frequency',
  category: 'attribute' as const,
})
export const DURATION = asConcept({
  id: '103335007',
  name: 'Duration',
  category: 'attribute' as const,
})
export const HAS_STRENGTH = asConcept({
  id: '411117005',
  name: 'Has strength',
  category: 'attribute' as const,
})
export const TEMPORALLY_FOLLOWS = asConcept({
  id: '363708005',
  name: 'Temporally follows',
  category: 'attribute' as const,
})
export const DATE_TREATMENT_STARTED = asConcept({
  id: '413946009',
  name: 'Date treatment started',
  category: 'observable entity' as const,
})
export const ONCE_DAILY = asConcept({
  id: '229797004',
  name: 'Once daily',
  category: 'qualifier value' as const,
})
export const TWICE_A_DAY = asConcept({
  id: '229799001',
  name: 'Twice a day',
  category: 'qualifier value' as const,
})
export const THREE_TIMES_DAILY = asConcept({
  id: '229798009',
  name: 'Three times daily',
  category: 'qualifier value' as const,
})
export const FOUR_TIMES_DAILY = asConcept({
  id: '307439001',
  name: 'Four times daily',
  category: 'qualifier value' as const,
})
export const EVERY_MORNING = asConcept({
  id: '307472001',
  name: 'Every morning',
  category: 'qualifier value' as const,
})
export const EVENING = asConcept({
  id: '3157002',
  name: 'Evening',
  category: 'qualifier value' as const,
})
export const EVERY_EVENING = asConcept({
  id: '307473006',
  name: 'Every evening',
  category: 'qualifier value' as const,
})
export const ONCE_A_DAY_AT_BEDTIME = asConcept({
  id: '396142006',
  name: 'Once a day, at bedtime',
  category: 'qualifier value' as const,
})
export const ONCE_A_WEEK = asConcept({
  id: '225769003',
  name: 'Once a week',
  category: 'qualifier value' as const,
})
export const ONCE_MONTHLY = asConcept({
  id: '307450003',
  name: 'Once monthly',
  category: 'qualifier value' as const,
})
export const AS_REQUIRED = asConcept({
  id: '225761000',
  name: 'As required',
  category: 'qualifier value' as const,
})
export const BEFORE_MEAL = asConcept({
  id: '307165006',
  name: 'Before meal',
  category: 'qualifier value' as const,
})
export const MORNING = asConcept({
  id: '73775008',
  name: 'Morning',
  category: 'qualifier value' as const,
})
export const NIGHT_TIME = asConcept({
  id: '2546009',
  name: 'Night time',
  category: 'qualifier value' as const,
})
export const BEDTIME = asConcept({
  id: '21029003',
  name: 'Bedtime',
  category: 'qualifier value' as const,
})
export const DAILY = asConcept({
  id: '69620002',
  name: 'Daily',
  category: 'qualifier value' as const,
})
export const EVERY_FIFTEEN_MINUTES = asConcept({
  id: '225765009',
  name: 'Every fifteen minutes',
  category: 'qualifier value' as const,
})
export const EVERY_THIRTY_MINUTES = asConcept({
  id: '225767001',
  name: 'Every thirty minutes',
  category: 'qualifier value' as const,
})
export const HOURLY = asConcept({
  id: '225768006',
  name: 'Hourly',
  category: 'qualifier value' as const,
})
export const EVERY_TWO_HOURS = asConcept({
  id: '225750008',
  name: 'Every two hours',
  category: 'qualifier value' as const,
})
export const EVERY_THREE_HOURS = asConcept({
  id: '225753005',
  name: 'Every three hours',
  category: 'qualifier value' as const,
})
export const EVERY_FOUR_HOURS = asConcept({
  id: '225756002',
  name: 'Every four hours',
  category: 'qualifier value' as const,
})
export const EVERY_SIX_HOURS = asConcept({
  id: '307468000',
  name: 'Every six hours',
  category: 'qualifier value' as const,
})
export const EVERY_EIGHT_HOURS = asConcept({
  id: '307469008',
  name: 'Every eight hours',
  category: 'qualifier value' as const,
})
export const EVERY_TWELVE_HOURS = asConcept({
  id: '307470009',
  name: 'Every twelve hours',
  category: 'qualifier value' as const,
})
export const EVERY_TWENTY_FOUR_HOURS = asConcept({
  id: '396125000',
  name: 'Every twenty four hours',
  category: 'qualifier value' as const,
})
export const EVERY_FORTY_EIGHT_HOURS = asConcept({
  id: '396131002',
  name: 'Every forty eight hours',
  category: 'qualifier value' as const,
})
export const EVERY_SEVENTY_TWO_HOURS = asConcept({
  id: '396143001',
  name: 'Every seventy two hours',
  category: 'qualifier value' as const,
})
export const ALTERNATE_DAYS = asConcept({
  id: '225760004',
  name: 'Alternate days',
  category: 'qualifier value' as const,
})
export const TWICE_WEEKLY = asConcept({
  id: '229800002',
  name: 'Twice weekly',
  category: 'qualifier value' as const,
})
export const THREE_TIMES_WEEKLY = asConcept({
  id: '229804006',
  name: 'Three times weekly',
  category: 'qualifier value' as const,
})
export const TWICE_MONTHLY = asConcept({
  id: '307451004',
  name: 'Twice monthly',
  category: 'qualifier value' as const,
})
export const THREE_TIMES_MONTHLY = asConcept({
  id: '307452006',
  name: 'Three times monthly',
  category: 'qualifier value' as const,
})
export const SUFFICIENT_DOSE_AMOUNT = asConcept({
  id: '769397007',
  name: 'Sufficient dose amount',
  category: 'qualifier value' as const,
})
export const STAT = asConcept({
  id: '49499008',
  name: 'Stat',
  category: 'qualifier value' as const,
})
export const SPECIFIED_TIME = asConcept({
  id: '410586007',
  name: 'Specified time',
  category: 'qualifier value' as const,
})
export const HAS_BASIC_DOSE_FORM = asConcept({
  id: '736476002',
  name: 'Has basic dose form',
  category: 'attribute' as const,
})
export const HAS_DOSE_FORM_INTENDED_SITE = asConcept({
  id: '736474004',
  name: 'Has dose form intended site',
  category: 'attribute' as const,
})
export const HAS_UNIT_OF_PRESENTATION = asConcept({
  id: '763032000',
  name: 'Has unit of presentation',
  category: 'attribute' as const,
})
export const HAS_PRESENTATION_STRENGTH_NUMERATOR_VALUE = asConcept({
  id: '1142135004',
  name: 'Has presentation strength numerator value',
  category: 'attribute' as const,
})
export const HAS_PRESENTATION_STRENGTH_NUMERATOR_UNIT = asConcept({
  id: '732945000',
  name: 'Has presentation strength numerator unit',
  category: 'attribute' as const,
})
export const HAS_PRESENTATION_STRENGTH_DENOMINATOR_VALUE = asConcept({
  id: '1142136003',
  name: 'Has presentation strength denominator value',
  category: 'attribute' as const,
})
export const HAS_PRESENTATION_STRENGTH_DENOMINATOR_UNIT = asConcept({
  id: '732947008',
  name: 'Has presentation strength denominator unit',
  category: 'attribute' as const,
})
