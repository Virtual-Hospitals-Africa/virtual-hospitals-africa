import { z } from 'zod'
import { type Decimal } from '../util/decimal.ts'
import * as validators from '../util/validators.ts'
import compact from '../util/compact.ts'
import partition from '../util/partition.ts'
import { assertArrayEmpty } from '../util/arraySize.ts'
import { assert } from 'std/assert/assert.ts'
import { isAtom, Units, UNITS_ARRAY } from './s_expression.ts'
import { asExistence } from './existence.ts'
import { MEDICATION_CATEGORIES, PrescriptionFrequencies, type PrescriptionFrequency } from './medications.ts'
import { AgeDetermination, Coordinates, ExactTimeSpecification, Existence, Maybe, NonNullableProperty } from '../types.ts'
import { snomed_category } from '../util/validators.ts'
import { SnomedCategory, WarningSignPriority } from '../db.d.ts'
import {
  ALLERGIC_CONDITION,
  ATTRIBUTE,
  CAUSATIVE_AGENT,
  CLINICAL_FINDING,
  EVALUATION_FOR_SIGNS_AND_SYMPTOMS_OF_PHYSICAL_HEALTH_PROBLEMS,
  EVENT,
  MEASUREMENT_PROCEDURE,
  NO_QUALIFIER,
  PATIENT_MANAGEMENT_PROCEDURE,
  PROCEDURE,
  TIME_OF_ONSET,
} from './snomed_concepts.ts'
import keys from '../util/keys.ts'

export type Comparisons = '>' | '<' | '>=' | '<=' | '='

export type SnomedConcept = {
  name: string
  category: SnomedCategory
}

type Duration = ExactTimeSpecification

// A positive number with free-text units, as in a strength of 500 "mg" or a dosage of 1 "tablet"
export type MedicationMeasurement = {
  value: number
  units: string
}

// The strength of one active ingredient, named as the substance the strength is of (its basis of strength)
export type MedicationStrength = MedicationMeasurement & {
  ingredient: Lang['snomed_concept']
}

// What a medication's strengths are per: an amount, as in 25 mg/mL, or a time, as a patch's 100 mcg/24 hour
export type MedicationPer =
  | { type: 'amount'; amount: MedicationMeasurement }
  | { type: 'time'; time: ExactTimeSpecification }
  | null

// Every dose is the same, as of most medications
export type SingleDose = {
  type: 'single'
  // One per active ingredient, in the order the product names them
  strengths: MedicationStrength[]
  // What every strength is per, or null when per unit of presentation (a tablet)
  per: MedicationPer
}

// A brand sold as a pack of several kinds of dose, as of pink and yellow tablets, each taken on a schedule of its own
export type MultiDose = {
  type: 'multi'
  // What every strength of every dose is per, or null when per unit of presentation (a tablet)
  per: MedicationPer
  doses: {
    // Tells the doses of the pack apart, "Pink tablet" or "125 mg capsule"
    description: string
    // One per active ingredient of this dose
    strengths: MedicationStrength[]
  }[]
}

// The SNOMED categories a (medication) may name, see MEDICATION_CATEGORIES
export type MedicationCategory = typeof MEDICATION_CATEGORIES[number]

// One way the patient takes a medication. Several when it changed, as with a tapering dose, or for each dose of a pack.
export type TakingMedicationSchedule = {
  dosage: MedicationMeasurement | null
  frequency: PrescriptionFrequency | { every: ExactTimeSpecification } | null
  duration: Duration | null
  // Which of a pack's doses is taken, by its description in MultiDose. Null when every dose is the same.
  dose_description: string | null
  // YYYY-MM-DD
  start: string | null
}

export type EventValue = {
  atom: 'event'
  datetime: string
  location: Coordinates | null
}

type NonQueryableBaseLang = {
  snomed_concept: SnomedConcept
  link: {
    title: string
    href: string
    thumbnail_href: string | null
  }
  excluding: {
    finding: Lang['finding' | 'measurement']
  }
  evaluates: {
    expression: QueryableSingleNode
  }

  time_ago: Duration
  // Only ever appears inside a comparison, never as a standalone query
  timestamp_of_event: {
    atom: 'timestamp_of_event'
    event_snomed_concept: Lang['snomed_concept']
    subject: (InsertableFinding & { atom: 'finding' }) | Lang['condition']
  }

  // Represents a task rule definition. Its procedure is what is to be done
  task: {
    description: string
    ages: AgeDetermination[]
    due_to: QueryableEvidenceNode
    to_be_done: ToBeDone
    // Answering "None of the above" rules out the possible diagnosis the task is due to, because
    // the task tests that diagnosis itself rather than, say, checking it for urgent signs.
    // Written as a trailing `rules_out_diagnosis` in the lisp.
    rules_out_diagnosis: boolean
  }
  system_priority_evaluation: {
    description: string
    ages: AgeDetermination[]
    due_to: QueryableEvidenceNode
    priority: WarningSignPriority
  }
  system_diagnosis_rule: {
    description: string
    ages: AgeDetermination[]
    due_to: QueryableEvidenceNode
    diagnosis: Lang['diagnosis']
  }
  // A body site the warning signs page can be filtered by, together with the findings its
  // guide page tells the nurse to check for. Declared in s_expression/finding_site_findings.
  finding_site_findings: {
    label: string
    finding_site_structure: Lang['snomed_concept']
    excluding_structures: Lang['snomed_concept'][]
    clinical_findings: Lang['finding'][]
  }
  /*
    A medicine as specifically as it is known: a medicinal product ("Product containing only
    amoxicillin"), a medicinal product form ("... in oral dose form") or a clinical drug
    ("... 500 milligram/1 each conventional release oral capsule"). form, route and doses are
    only what the concept does not already say.
  */
  medication: {
    snomed_concept: Lang['snomed_concept'] & { category: MedicationCategory }
    form: Lang['snomed_concept'] | null
    route: Lang['snomed_concept'] | null
    // The strengths of what is taken, or null when they are not given
    doses: SingleDose | MultiDose | null
    medication_id: string | null // medications UUID, the manufactured (brand) medication
  }
}

type QueryableMultiBaseLang = {
  not: {
    expression: QueryableEvidenceNode
  }
  and: {
    expressions: QueryableEvidenceNode[]
  }
  any2: {
    expressions: QueryableEvidenceNode[]
  }
  or: {
    expressions: QueryableEvidenceNode[]
  }
}

export type RecordHistory = 'ever' | 'this_encounter'
export type FindingOrConditionHistory = 'active' | RecordHistory

type QueryableSingleBaseLang =
  & {
    finding: {
      root_snomed_concept: Lang['snomed_concept'] | null
      specific_snomed_concept: Lang['snomed_concept'] | null
      value_snomed_concept: Lang['snomed_concept'] | null
      qualifiers: Lang['qualifier'][]
      attributes: Lang['attribute'][]
      excluding: Lang['excluding'][]
      exact: boolean
      history: FindingOrConditionHistory
      existence: Existence | 'Any'
    }
    procedure: {
      root_snomed_concept: Lang['snomed_concept'] | null
      specific_snomed_concept: Lang['snomed_concept'] | null
      value:
        | null
        | Lang['snomed_concept']
        | Lang['link']
        | Lang['measurement'][]
        | MatchingFinding[]
      qualifiers: Lang['qualifier'][]
      attributes: Lang['attribute'][]
      permissions?: Array<{
        type: 'done_by' | 'approved_by'
        role: 'doctor' | 'nurse' | 'specialist' | 'shcp'
        specialty?: string
      }>
      history: RecordHistory
    }
    evaluation: {
      root_snomed_concept: Lang['snomed_concept'] | null
      specific_snomed_concept: Lang['snomed_concept'] | null
      value_snomed_concept: Lang['snomed_concept'] | null
      evaluates: null | Lang['evaluates']
      qualifiers: Lang['qualifier'][]
      attributes: Lang['attribute'][]
      history: RecordHistory
    }
    attribute: {
      root_snomed_concept: Lang['snomed_concept']
      specific_snomed_concept: Lang['snomed_concept']
      // A number is a concrete value, as SNOMED gives the 25 of a 25 mg strength
      value: Lang['snomed_concept'] | EventValue | number
    }
    qualifier: {
      specific_snomed_concept: Lang['snomed_concept']
      qualifiers: Lang['qualifier'][]
    }
    diagnosis: {
      snomed_concept: Lang['snomed_concept']
      certainty_qualifier: 'definite' | 'probable' | 'equivocal' | 'possible' | 'improbable'
    }
    measurement: {
      snomed_concept: Lang['snomed_concept']
      units: Units
      history: RecordHistory
    }
    condition: {
      snomed_concept: Lang['snomed_concept']
      history: FindingOrConditionHistory
      possible: boolean
      negative: boolean
    }
    // The patient says they take a medication. Inserted as a finding, see db/models/patient_findings.ts
    taking_medication: {
      medication: Lang['medication']
      // What they take it for: a condition they are on record as having
      taken_for: Lang['condition'] | null
      schedules: TakingMedicationSchedule[]
      notes: string | null
    }
    // prescription: {
    //   medication: Lang['medication']
    //   taken_for: Lang['condition']
    //   schedules: {
    //     frequency: Lang['snomed_concept'] | null
    //     dosage: { value: number; units: string } | null
    //     duration: Duration | null
    //     start: string | null
    //   }[]
    //   notes: string | null
    // }
  }
  & {
    [Comp in Comparisons]:
      | {
        type: 'measurement'
        measurement: Lang['measurement']
        value: Decimal
      }
      | {
        type: 'event_time_comparison'
        timestamp_of_event: Lang['timestamp_of_event']
        duration: Duration
      }
  }

export type MeasurementComparison = Lang[Comparisons] & { type: 'measurement' }

export type EventTimeComparison = Lang[Comparisons] & { type: 'event_time_comparison' }

type BaseLang = NonQueryableBaseLang & QueryableSingleBaseLang & QueryableMultiBaseLang

export type Lang = {
  [Atom in keyof BaseLang]: {
    atom: Atom
  } & BaseLang[Atom]
}

export type AnyNode = Lang[keyof Lang]

export type QueryableSingleNode = Lang[keyof QueryableSingleBaseLang] | Lang['or' | 'and']

export type QueryableEvidenceNode = QueryableSingleNode | Lang[keyof QueryableMultiBaseLang]

export type InsertableFindingBase = NonNullableProperty<Lang['finding'], 'root_snomed_concept' | 'specific_snomed_concept'> & {
  existence: Existence
}

export type PositiveCondition = Lang['condition'] & { negative: false }

// A timestamp_of_event whose subject can be inserted as a finding, as when a
// check_for is answered. Query contexts (due_to) may instead use an
// active condition subject, which is only ever matched, never inserted.
export type InsertableTimestampOfEvent = Lang['timestamp_of_event'] & {
  subject: InsertableFinding & { atom: 'finding' }
}

export type InsertableEventTimeComparison = EventTimeComparison & {
  timestamp_of_event: InsertableTimestampOfEvent
}

export type MatchingFinding = Omit<InsertableFindingBase, 'existence'> & { existence: 'Any' }

export type InsertableFinding = InsertableFindingBase | MeasurementComparison

export type ToBeDone = NonNullableProperty<Lang['procedure'], 'root_snomed_concept' | 'specific_snomed_concept' | 'value'>

export type ToBeDoneProcedureLink = ToBeDone & { value: Lang['link'] }
export type ToBeDoneProcedureProcedure = ToBeDone & { value: Lang['snomed_concept'] }
export type ToBeDoneProcedureCheckFor = ToBeDone & { value: Lang['finding'][] }
export type ToBeDoneProcedureMeasurements = ToBeDone & { value: Lang['measurement'][] }

export type SnomedConceptAttribute = Omit<Lang['attribute'], 'value'> & { value: Lang['snomed_concept'] }

const snomed_concept: z.ZodType<Lang['snomed_concept']> = z
  .object({
    atom: z.literal('snomed_concept'),
    args: z.tuple([z.string(), snomed_category]),
  }).transform(({ atom, args: [name, category] }) => ({
    atom,
    name,
    category,
  }))
  .describe('snomed_concept')

function isSnomedConcept(node: Maybe<AnyNode>): node is Lang['snomed_concept'] {
  return !!node && isAtom(node, 'snomed_concept')
}

export const qualifier: z.ZodType<Lang['qualifier']> = z.lazy(() =>
  z.object({
    atom: z.literal('qualifier'),
    args: z.tuple([
      snomed_concept,
      qualifier.optional(),
      qualifier.optional(),
      qualifier.optional(),
      qualifier.optional(),
      qualifier.optional(),
      qualifier.optional(),
    ])
      .transform(
        ([specific_snomed_concept, ...rest]) => {
          const nodes = compact(rest)

          return {
            specific_snomed_concept,
            qualifiers: nodes,
          }
        },
      ),
  }).transform(({ atom, args }) => ({
    atom,
    ...args,
  }))
).describe('qualifier')

const attribute_or_qualifier: z.ZodType<
  Lang['attribute'] | Lang['qualifier']
> = z.lazy(() =>
  z.union([
    attribute,
    event,
    qualifier,
  ])
).describe('attribute | qualifier')

const snomed_concept_or_attribute_or_qualifier: z.ZodType<
  | Lang['snomed_concept']
  | Lang['attribute']
  | Lang['qualifier']
> = z.lazy(() =>
  z.union([
    snomed_concept,
    attribute_or_qualifier,
  ])
).describe('snomed_concept_id | attribute | qualifier')

const attribute_or_qualifier_or_excluding: z.ZodType<
  | Lang['attribute']
  | Lang['qualifier']
  | Lang['excluding']
> = z.lazy(() =>
  z.union([
    attribute_or_qualifier,
    excluding,
  ])
).describe('snomed_concept_id | attribute | qualifier | excluding')

const snomed_concept_or_attribute_or_qualifier_or_excluding: z.ZodType<
  | Lang['snomed_concept']
  | Lang['attribute']
  | Lang['qualifier']
  | Lang['excluding']
> = z.lazy(() =>
  z.union([
    snomed_concept_or_attribute_or_qualifier,
    excluding,
  ])
).describe('snomed_concept_id | attribute | qualifier | excluding')

function isQualifier(node: AnyNode): node is Lang['qualifier'] {
  return node.atom === 'qualifier'
}

function isAttribute(node: AnyNode): node is Lang['attribute'] {
  return node.atom === 'attribute'
}

function isExcluding(node: AnyNode): node is Lang['excluding'] {
  return node.atom === 'excluding'
}

export const finding_base: z.ZodType<Lang['finding']> = z.lazy(() =>
  z.object({
    atom: z.literal('finding'),
    args: z.tuple([
      snomed_concept_or_attribute_or_qualifier_or_excluding.optional(),
      snomed_concept_or_attribute_or_qualifier_or_excluding.optional(),
      snomed_concept_or_attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
    ]),
  }).transform(
    (
      {
        atom,
        args: [
          root_snomed_concept = null,
          specific_snomed_concept = null,
          value_snomed_concept = null,
          ...rest
        ],
      },
    ) => {
      const nodes = compact(rest)

      if (value_snomed_concept && !isSnomedConcept(value_snomed_concept)) {
        nodes.unshift(value_snomed_concept)
        value_snomed_concept = null
      }

      if (
        specific_snomed_concept && !isSnomedConcept(specific_snomed_concept)
      ) {
        assert(!isSnomedConcept(value_snomed_concept))
        nodes.unshift(specific_snomed_concept)
        specific_snomed_concept = null
      }

      if (root_snomed_concept && !isSnomedConcept(root_snomed_concept)) {
        assert(!isSnomedConcept(value_snomed_concept))
        assert(!isSnomedConcept(specific_snomed_concept))
        nodes.unshift(root_snomed_concept)
        root_snomed_concept = null
      }

      const [qualifiers, non_qualifiers] = partition(nodes, isQualifier)
      const [attributes, non_attributes] = partition(non_qualifiers, isAttribute)
      const [excluding, unmatched] = partition(non_attributes, isExcluding)
      assert(!unmatched.length, 'Only one excluding clause supported')

      return {
        atom,
        root_snomed_concept,
        specific_snomed_concept,
        value_snomed_concept,
        qualifiers,
        attributes,
        excluding,
        exact: false,
        history: 'this_encounter' as const,
        existence: asExistence(value_snomed_concept),
      }
    },
  )
).describe('finding_base')

// TODO: this or this or that approach makes the error messages super hard to read
// Perhaps we look and see what the person put there and then try parsing with that
export const clinical_finding: z.ZodType<NonNullableProperty<Lang['finding'], 'root_snomed_concept'>> = z.lazy(() =>
  z.object({
    atom: z.literal('clinical_finding'),
    args: z.tuple([
      snomed_concept_or_attribute_or_qualifier_or_excluding.optional(),
      snomed_concept_or_attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
      attribute_or_qualifier_or_excluding.optional(),
    ]),
  }).transform(
    (
      {
        args: [
          specific_snomed_concept = null,
          value_snomed_concept = null,
          ...rest
        ],
      },
    ) => {
      const nodes = compact(rest)

      if (value_snomed_concept && !isSnomedConcept(value_snomed_concept)) {
        nodes.unshift(value_snomed_concept)
        value_snomed_concept = null
      }

      if (
        specific_snomed_concept && !isSnomedConcept(specific_snomed_concept)
      ) {
        assert(!isSnomedConcept(value_snomed_concept))
        nodes.unshift(specific_snomed_concept)
        specific_snomed_concept = null
      }

      const [qualifiers, non_qualifiers] = partition(nodes, isQualifier)
      const [attributes, non_attributes] = partition(non_qualifiers, isAttribute)
      const [excluding, unmatched] = partition(non_attributes, isExcluding)
      assert(!unmatched.length, 'Only one excluding clause supported')

      return {
        atom: 'finding' as const,
        root_snomed_concept: {
          atom: 'snomed_concept' as const,
          name: CLINICAL_FINDING.name,
          category: CLINICAL_FINDING.category,
        },
        specific_snomed_concept,
        value_snomed_concept,
        qualifiers,
        attributes,
        excluding,
        exact: false,
        history: 'this_encounter' as const,
        existence: asExistence(value_snomed_concept),
      }
    },
  )
).describe('clinical_finding')

export const positive_finding: z.ZodType<Lang['finding']> = z.lazy(() => finding_base.or(clinical_finding).or(allergy).or(history_finding)).describe(
  'positive_finding',
)

export const finding: z.ZodType<Lang['finding']> = z.lazy(() => positive_finding.or(no_finding)).describe('finding')

export const no: z.ZodType<Lang['finding' | 'condition']> = z.lazy(() =>
  z.object({
    atom: z.literal('no'),
    args: z.tuple([positive_finding.or(active).or(history).or(condition)]),
  }).transform(({ args: [finding_or_condition] }) => {
    if (finding_or_condition.atom === 'condition') {
      assert(!finding_or_condition.possible, 'possible only makes sense when loosening the bounds of positive conditions to look for')
      assert(!finding_or_condition.negative, 'already negative')
      return {
        ...finding_or_condition,
        negative: true,
      }
    }
    assert(!finding_or_condition.value_snomed_concept, 'Attempt to overwrite value_snomed_concept with (no)')
    return {
      ...finding_or_condition,
      value_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...NO_QUALIFIER,
      },
      existence: 'No' as const,
    }
  })
).describe('no')

export const no_finding: z.ZodType<Lang['finding']> = z.lazy(() => no)
  .refine((finding) => finding.atom === 'finding', {
    message: 'root_snomed_concept is required for an insertable finding',
    path: ['args'],
  })
  .transform((finding) => finding as Lang['finding'])
  .describe('no_finding')

const time_unit = z.enum([
  'second',
  'minute',
  'hour',
  'day',
  'week',
  'month',
  'year',
])

export const time_ago: z.ZodType<Lang['time_ago']> = z.lazy(() =>
  z.object({
    atom: z.literal('time_ago'),
    args: z.tuple([validators.positive_integer, time_unit]),
  }).transform(({ atom, args: [value, units] }) => ({ atom, value, units }))
).describe('time_ago')

export const insertable_finding_base: z.ZodType<InsertableFindingBase> = z.lazy(() => finding)
  .refine(
    (finding) => finding.root_snomed_concept != null,
    {
      message: 'root_snomed_concept is required for an insertable finding',
      path: ['args'],
    },
  )
  .refine(
    (finding) => finding.specific_snomed_concept != null,
    {
      message: 'specific_snomed_concept is required for an insertable finding',
      path: ['args'],
    },
  ).refine(
    (finding) => finding.existence !== 'Any',
    {
      message: 'existence cannot be "Any" for an insertable finding, that only makes sense in the context of a query',
      path: ['args'],
    },
  )
  // .refine doesn't do type winnowing
  .transform((finding) => finding as InsertableFindingBase)
  .describe('insertable_finding_base')

export const evaluates: z.ZodType<Lang['evaluates']> = z.lazy(() =>
  z.object({
    atom: z.literal('evaluates'),
    args: z.tuple([any_query_single]),
  }).transform(({ atom, args: [expression] }) => ({
    atom,
    expression,
  }))
).describe('evaluates')

const attribute_or_qualifier_or_evaluates: z.ZodType<
  Lang['attribute'] | Lang['qualifier'] | Lang['evaluates']
> = z.lazy(() =>
  z.union([
    attribute_or_qualifier,
    evaluates,
  ])
).describe('attribute | qualifier | evaluates')

const snomed_concept_or_attribute_or_qualifier_or_evaluates: z.ZodType<
  | Lang['snomed_concept']
  | Lang['attribute']
  | Lang['qualifier']
  | Lang['evaluates']
> = z.lazy(() =>
  z.union([
    snomed_concept,
    attribute_or_qualifier_or_evaluates,
  ])
).describe('snomed_concept | attribute | qualifier | evaluates')

function isEvaluates(node: AnyNode): node is Lang['evaluates'] {
  return node.atom === 'evaluates'
}

export const evaluation: z.ZodType<Lang['evaluation']> = z.lazy(() =>
  z.object({
    atom: z.literal('evaluation'),
    args: z.tuple([
      snomed_concept_or_attribute_or_qualifier_or_evaluates.optional(),
      snomed_concept_or_attribute_or_qualifier_or_evaluates.optional(),
      snomed_concept_or_attribute_or_qualifier_or_evaluates.optional(),
      attribute_or_qualifier_or_evaluates.optional(),
      attribute_or_qualifier_or_evaluates.optional(),
      attribute_or_qualifier_or_evaluates.optional(),
      attribute_or_qualifier_or_evaluates.optional(),
      attribute_or_qualifier_or_evaluates.optional(),
    ]),
  }).transform(
    (
      {
        atom,
        args: [
          root_snomed_concept = null,
          specific_snomed_concept = null,
          value_snomed_concept = null,
          ...rest
        ],
      },
    ) => {
      const nodes = compact(rest)

      if (value_snomed_concept && !isSnomedConcept(value_snomed_concept)) {
        nodes.unshift(value_snomed_concept)
        value_snomed_concept = null
      }

      if (
        specific_snomed_concept && !isSnomedConcept(specific_snomed_concept)
      ) {
        assert(!isSnomedConcept(value_snomed_concept))
        nodes.unshift(specific_snomed_concept)
        specific_snomed_concept = null
      }

      if (root_snomed_concept && !isSnomedConcept(root_snomed_concept)) {
        assert(!isSnomedConcept(value_snomed_concept))
        assert(!isSnomedConcept(specific_snomed_concept))
        nodes.unshift(root_snomed_concept)
        root_snomed_concept = null
      }

      const [qualifiers, others1] = partition(nodes, isQualifier)
      const [attributes, others2] = partition(others1, isAttribute)
      const [evaluates = null, ...more_evaluates] = others2.filter(isEvaluates)

      assertArrayEmpty(more_evaluates)

      return {
        atom,
        root_snomed_concept,
        specific_snomed_concept,
        value_snomed_concept,
        qualifiers,
        evaluates,
        attributes,
        history: 'this_encounter' as const,
      }
    },
  )
).describe('evaluation')

// A concrete value, as SNOMED gives the 25 of a 25 mg strength. The parser gives numbers as text.
const concrete_value = z.union([
  z.number(),
  z.string().regex(/^-?(\d+(\.\d+)?|\.\d+)$/).transform(Number),
])

const attribute_base: z.ZodType<Lang['attribute']> = z.lazy(() =>
  z.object({
    atom: z.literal('attribute'),
    args: z.union([
      z.tuple([snomed_concept, z.union([snomed_concept, concrete_value])]),
      z.tuple([snomed_concept, snomed_concept, z.union([snomed_concept, concrete_value])]),
    ]),
  }).transform(({ atom, args }) => {
    // If only 2 arguments are provided these are the specific concept and the value so we shift
    if (args.length === 2) {
      const [specific_snomed_concept, value] = args
      return {
        atom,
        root_snomed_concept: {
          atom: 'snomed_concept' as const,
          name: ATTRIBUTE.name,
          category: ATTRIBUTE.category,
        },
        specific_snomed_concept,
        value,
      }
    }
    const [root_snomed_concept, specific_snomed_concept, value] = args
    return {
      atom,
      root_snomed_concept,
      specific_snomed_concept,
      value,
    }
  })
).describe('attribute_base')

const excluding: z.ZodType<Lang['excluding']> = z.lazy(() =>
  z.object({
    atom: z.literal('excluding'),
    args: z.tuple([finding.or(measurement)]),
  }).transform((
    { args: [finding] },
  ) => ({
    atom: 'excluding' as const,
    finding,
  }))
).describe('excluding')

export const finding_site: z.ZodType<SnomedConceptAttribute> = z.lazy(() =>
  z.object({
    atom: z.literal('finding_site'),
    args: z.tuple([snomed_concept]),
  }).transform((
    { args: [value] },
  ) => ({
    atom: 'attribute' as const,
    root_snomed_concept: {
      atom: 'snomed_concept' as const,
      name: ATTRIBUTE.name,
      category: ATTRIBUTE.category,
    },
    specific_snomed_concept: {
      atom: 'snomed_concept' as const,
      name: 'Finding site',
      category: 'attribute' as const,
    },
    value,
  }))
).describe('finding_site')

export const event: z.ZodType<Lang['attribute']> = z.lazy(() =>
  z.object({
    atom: z.literal('event'),
    args: z.tuple([snomed_concept, z.string()]),
  }).transform(({ args: [specific_snomed_concept, datetime] }) => ({
    atom: 'attribute' as const,
    root_snomed_concept: {
      atom: 'snomed_concept' as const,
      name: EVENT.name,
      category: EVENT.category,
    },
    specific_snomed_concept,
    value: { atom: 'event' as const, datetime, location: null },
  }))
).describe('event')

const timestamp_of_event_subject = z.lazy(() => insertable_finding_base.or(any_positive_condition))

export const timestamp_of_event_base: z.ZodType<Lang['timestamp_of_event']> = z.lazy(() =>
  z.object({
    atom: z.literal('timestamp_of_event'),
    args: z.tuple([snomed_concept, timestamp_of_event_subject]),
  }).transform(({ args: [event_snomed_concept, subject] }) => ({
    atom: 'timestamp_of_event' as const,
    event_snomed_concept,
    subject,
  }))
).describe('timestamp_of_event_base')

export const onset: z.ZodType<Lang['timestamp_of_event']> = z.lazy(() =>
  z.object({
    atom: z.literal('onset'),
    args: z.tuple([timestamp_of_event_subject]),
  }).transform(({ args: [subject] }) => ({
    atom: 'timestamp_of_event' as const,
    event_snomed_concept: {
      atom: 'snomed_concept' as const,
      name: TIME_OF_ONSET.name,
      category: TIME_OF_ONSET.category,
    },
    subject,
  }))
).describe('onset')

export const timestamp_of_event: z.ZodType<Lang['timestamp_of_event']> = z.lazy(() => z.union([timestamp_of_event_base, onset])).describe('timestamp_of_event')

export const insertable_timestamp_of_event: z.ZodType<InsertableTimestampOfEvent> = z.lazy(() =>
  timestamp_of_event
    .refine(
      (node) => node.subject.atom === 'finding',
      {
        message: 'the subject of an insertable timestamp_of_event must be a finding, not an active_condition',
        path: ['args'],
      },
    )
    // .refine doesn't do type winnowing
    .transform((node) => node as InsertableTimestampOfEvent)
).describe('insertable_timestamp_of_event')

export const attribute: z.ZodType<Lang['attribute']> = z.lazy(() => z.union([attribute_base, finding_site, event])).describe('attribute')

export const measurement: z.ZodType<Lang['measurement']> = z.lazy(() =>
  z.object({
    atom: z.literal('measurement'),
    args: z.tuple([snomed_concept, z.enum(UNITS_ARRAY)]),
  }).transform(({ atom, args: [snomed_concept, units] }) => ({
    atom,
    snomed_concept,
    units,
    history: 'this_encounter' as const,
  }))
).describe('measurement')

export const condition: z.ZodType<Lang['condition']> = z.lazy(
  () =>
    z.object({
      atom: z.literal('condition'),
      args: z.tuple([snomed_concept, z.literal('possible').optional()]),
    }).transform(({ atom, args: [snomed_concept, possible] }) => ({
      atom,
      snomed_concept,
      history: 'active' as const,
      possible: !!possible,
      negative: false,
    })),
).describe('condition')

export const any_positive_condition: z.ZodType<Lang['condition']> = z.lazy(() => condition.or(active).or(history_condition))

// As a shorthand, when talking about allergies we are asking about those that are active by default
export const allergy: z.ZodType<InsertableFindingBase & { history: 'active' }> = z.lazy(
  () =>
    z.object({
      atom: z.literal('allergy'),
      args: z.tuple([snomed_concept.optional()]),
    }).transform(({ args: [snomed_concept] }) => ({
      atom: 'finding' as const,
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: CLINICAL_FINDING.name,
        category: CLINICAL_FINDING.category,
      },
      specific_snomed_concept: {
        atom: 'snomed_concept' as const,
        name: ALLERGIC_CONDITION.name,
        category: ALLERGIC_CONDITION.category,
      },
      value_snomed_concept: null,
      excluding: [],
      qualifiers: [],
      attributes: snomed_concept
        ? [{
          atom: 'attribute' as const,
          root_snomed_concept: {
            atom: 'snomed_concept' as const,
            name: ATTRIBUTE.name,
            category: ATTRIBUTE.category,
          },
          specific_snomed_concept: {
            atom: 'snomed_concept' as const,
            name: CAUSATIVE_AGENT.name,
            category: CAUSATIVE_AGENT.category,
          },
          value: snomed_concept,
        }]
        : [],
      exact: false,
      history: 'active' as const,
      existence: 'Yes' as const,
    })),
).describe('allergy')

export const procedure_base: z.ZodType<Lang['procedure']> = z.lazy(() =>
  z.object({
    atom: z.literal('procedure'),
    args: z.tuple([
      snomed_concept_or_attribute_or_qualifier.optional(),
      snomed_concept_or_attribute_or_qualifier.optional(),
      attribute_or_qualifier.or(link).optional(),
      attribute_or_qualifier.optional(),
      attribute_or_qualifier.optional(),
      attribute_or_qualifier.optional(),
      attribute_or_qualifier.optional(),
      attribute_or_qualifier.optional(),
      attribute_or_qualifier.optional(),
    ])
      .transform(
        (
          [
            root_snomed_concept = null,
            specific_snomed_concept = null,
            maybe_link = null,
            ...rest
          ],
        ) => {
          const nodes = compact(rest)

          if (
            specific_snomed_concept && !isSnomedConcept(specific_snomed_concept)
          ) {
            nodes.unshift(specific_snomed_concept)
            specific_snomed_concept = null
          }

          if (root_snomed_concept && !isSnomedConcept(root_snomed_concept)) {
            assert(!isSnomedConcept(specific_snomed_concept))
            nodes.unshift(root_snomed_concept)
            root_snomed_concept = null
          }

          if (maybe_link && (maybe_link.atom !== 'link')) {
            assert(maybe_link.atom === 'attribute' || maybe_link.atom === 'qualifier')
            nodes.unshift(maybe_link)
            maybe_link = null
          }

          const [qualifiers, attributes] = partition(nodes, isQualifier)

          return {
            root_snomed_concept,
            specific_snomed_concept,
            qualifiers,
            attributes,
            value: maybe_link,
            history: 'this_encounter' as const,
          }
        },
      ),
  }).transform(({ atom, args }) => ({
    atom,
    ...args,
  }))
).describe('procedure_base')

const can_check_for = z.lazy(() => insertable_finding_base)

export const check_for: z.ZodType<Lang['procedure']> = z.lazy(
  () =>
    z.object({
      atom: z.literal('check_for'),
      args: can_check_for.array(),
    }).transform(({ args: check_for }) => ({
      atom: 'procedure' as const,
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...PROCEDURE,
      },
      specific_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...EVALUATION_FOR_SIGNS_AND_SYMPTOMS_OF_PHYSICAL_HEALTH_PROBLEMS,
      },
      qualifiers: [],
      attributes: [],
      history: 'this_encounter' as const,
      value: check_for.map((node) => ({
        ...node,
        existence: 'Any' as const,
      })),
    })),
).describe('check_for')

export const measure: z.ZodType<Lang['procedure']> = z.lazy(
  () =>
    z.object({
      atom: z.literal('measure'),
      args: measurement.array(),
    }).transform(({ args: measurement_nodes }) => ({
      atom: 'procedure' as const,
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...PROCEDURE,
      },
      specific_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...MEASUREMENT_PROCEDURE,
      },
      qualifiers: [],
      attributes: [],
      history: 'this_encounter' as const,
      value: measurement_nodes,
    })),
).describe('measure')

const permission_role = z.lazy(() =>
  z.object({
    atom: z.literal('role'),
    args: z.tuple([z.enum(['doctor', 'nurse', 'specialist', 'shcp'])]),
  }).transform(({ args: [role] }) => role)
)

const permission_specialty = z.lazy(() =>
  z.object({
    atom: z.literal('specialty'),
    args: z.tuple([z.string()]),
  }).transform(({ args: [specialty] }) => specialty)
)

const permission_entry = z.lazy(() =>
  z.object({
    atom: z.literal('done_by').or(z.literal('approved_by')),
    args: z.tuple([permission_role, permission_specialty.optional()]),
  }).transform(({ atom, args: [role, specialty] }) => specialty !== undefined ? { type: atom, role, specialty } : { type: atom, role })
)

export const manage: z.ZodType<Lang['procedure']> = z.lazy(
  () =>
    z.object({
      atom: z.literal('manage'),
      args: z.tuple([snomed_concept]).rest(permission_entry),
    }).transform(({ args: [snomed_concept, ...permissions] }) => ({
      atom: 'procedure' as const,
      root_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...PROCEDURE,
      },
      specific_snomed_concept: {
        atom: 'snomed_concept' as const,
        ...PATIENT_MANAGEMENT_PROCEDURE,
      },
      qualifiers: [],
      attributes: [],
      history: 'this_encounter' as const,
      value: snomed_concept,
      ...(permissions.length ? { permissions } : {}),
    })),
).describe('manage')

export const procedure: z.ZodType<Lang['procedure']> = z.lazy(() =>
  procedure_base
    .or(check_for)
    .or(measure)
    .or(manage)
).describe('procedure')

export const to_be_done: z.ZodType<ToBeDone> = procedure
  .transform((procedure) => procedure as NonNullableProperty<typeof procedure, 'root_snomed_concept' | 'specific_snomed_concept' | 'value'>)
  .refine(
    (procedure) => procedure.root_snomed_concept != null,
    {
      message: 'root_snomed_concept is required for a defined clinical procedure',
      path: ['args'],
    },
  )
  .refine(
    (procedure) => procedure.specific_snomed_concept != null,
    {
      message: 'specific_snomed_concept is required for a defined clinical procedure',
      path: ['args'],
    },
  )
  .refine(
    (procedure) => procedure.value != null,
    {
      message: 'value is required for a defined clinical procedure',
      path: ['args'],
    },
  )
  .describe('to_be_done')

const comparator_operator = z.enum([
  '>',
  '<',
  '>=',
  '<=',
  '=',
])

export const measurement_comparator: z.ZodType<MeasurementComparison> = z.lazy(() =>
  z.object({
    atom: comparator_operator,
    args: z.tuple([measurement, validators.positive_decimal]),
  }).transform(({ atom, args: [measurement, value] }) => ({
    atom,
    type: 'measurement' as const,
    measurement,
    value,
  }))
).describe('measurement_comparator')

export const event_time_comparison: z.ZodType<Lang[Comparisons] & { type: 'event_time_comparison' }> = z.lazy(() =>
  z.object({
    atom: comparator_operator,
    args: z.tuple([timestamp_of_event, time_ago]),
  }).transform(({ atom, args: [timestamp_of_event, duration] }) => ({
    atom,
    type: 'event_time_comparison' as const,
    timestamp_of_event,
    duration,
  }))
).describe('event_time_comparison')

export const insertable_event_time_comparison: z.ZodType<InsertableEventTimeComparison> = z.lazy(() =>
  z.object({
    atom: comparator_operator,
    args: z.tuple([insertable_timestamp_of_event, time_ago]),
  }).transform(({ atom, args: [timestamp_of_event, duration] }) => ({
    atom,
    type: 'event_time_comparison' as const,
    timestamp_of_event,
    duration,
  }))
).describe('insertable_event_time_comparison')

export const comparator = z.lazy(() => measurement_comparator.or(event_time_comparison)).describe('comparator')

export const history: z.ZodType<
  | Lang['finding'] & { history: 'ever' }
  | Lang['condition'] & { history: 'ever' }
> = z.lazy(() =>
  z.object({
    atom: z.literal('history'),
    args: z.tuple([finding.or(condition).or(allergy)]),
  }).transform(({ args: [finding] }) => ({
    ...finding,
    history: 'ever' as const,
  }))
).describe('history')

export const active: z.ZodType<
  Lang['condition'] & { history: 'active' }
> = z.lazy(() =>
  z.object({
    atom: z.literal('active'),
    args: z.tuple([condition]),
  }).transform(({ args: [finding] }) => ({
    ...finding,
    history: 'active' as const,
  }))
).describe('active')

export const history_finding: z.ZodType<
  Lang['finding'] & { history: 'ever' }
> = z.lazy(() => history)
  .refine(
    (finding) => finding.atom === 'finding',
    {
      message: 'history_finding must be a finding',
      path: ['args'],
    },
  )
  // .refine doesn't do type winnowing
  .transform((finding) => finding as Lang['finding'] & { history: 'ever' })
  .describe('history_finding')

export const history_condition: z.ZodType<
  Lang['condition'] & { history: 'ever' }
> = z.lazy(() => history)
  .refine(
    (condition) => condition.atom === 'condition',
    {
      message: 'history_condition must be a condition',
      path: ['args'],
    },
  )
  // .refine doesn't do type winnowing
  .transform((condition) => condition as Lang['condition'] & { history: 'ever' })
  .describe('history_condition')

// (no (condition X)), (no (active (condition X))) and (no (history (condition X))): a condition with negative: true
export const no_condition: z.ZodType<Lang['condition'] & { negative: true }> = z.lazy(() => no)
  .refine(
    (condition) => condition.atom === 'condition',
    {
      message: 'no_condition must be a condition',
      path: ['args'],
    },
  )
  // .refine doesn't do type winnowing
  .transform((condition) => condition as Lang['condition'] & { negative: true })
  .describe('no_condition')

export const exact: z.ZodType<Lang['finding'] & { exact: true }> = z.lazy(() =>
  z.object({
    atom: z.literal('exact'),
    args: z.tuple([finding]),
  }).transform(({ args: [finding] }) => ({
    ...finding,
    exact: true as const,
  }))
).describe('exact')

export const link: z.ZodType<Lang['link']> = z.lazy(() =>
  z.object({
    atom: z.literal('link'),
    args: z.tuple([z.string(), z.string(), z.string().optional()]),
  }).transform(({ atom, args: [title, href, thumbnail_href = null] }) => ({
    atom,
    title,
    href,
    thumbnail_href,
  }))
).describe('link')

const age_determination = z.enum(['adult', 'older child', 'younger child'])
const ages = z.lazy(() =>
  z.object({
    atom: z.literal('ages'),
    args: age_determination.array(),
  }).transform(({ args }) => args)
    .or(age_determination.transform((age) => [age]))
    .or(z.literal('all_ages').transform(() => ['adult' as const, 'older child' as const, 'younger child' as const]))
).describe('ages')

export const task: z.ZodType<Lang['task']> = z.lazy(() =>
  z.object({
    atom: z.literal('task'),
    args: z.tuple([
      z.string(),
      ages,
      any_query_evidence,
      to_be_done,
    ]).or(z.tuple([
      z.string(),
      ages,
      any_query_evidence,
      to_be_done,
      z.literal('rules_out_diagnosis'),
    ])),
  }).transform(({ atom, args: [description, ages, due_to, to_be_done, rules_out_diagnosis] }) => ({
    atom,
    description,
    ages,
    due_to,
    to_be_done,
    rules_out_diagnosis: !!rules_out_diagnosis,
  }))
).describe('task')

export const system_priority_evaluation: z.ZodType<Lang['system_priority_evaluation']> = z.lazy(() =>
  z.object({
    atom: z.literal('system_priority_evaluation'),
    args: z.tuple([
      z.string(),
      ages,
      z.enum([
        'Emergency',
        'Very urgent',
        'Urgent',
      ]),
      any_query_evidence,
    ]),
  }).transform(({ atom, args: [description, ages, priority, due_to] }) => ({
    atom,
    description,
    ages,
    priority,
    due_to,
  }))
).describe('system_priority_evaluation')

export const insertable_finding: z.ZodType<InsertableFinding> = z.lazy(() => measurement_comparator.or(insertable_finding_base)).describe(
  'insertable_finding',
)

export const not: z.ZodType<Lang['not']> = z.lazy(() =>
  z.object({
    atom: z.literal('not'),
    args: z.tuple([any_query_evidence]),
  }).transform(({ atom, args: [expression] }) => ({
    atom,
    expression,
  }))
).describe('not')

export const or: z.ZodType<Lang['or']> = z.lazy(() =>
  z.object({
    atom: z.literal('or'),
    args: z.array(any_query_evidence),
  }).transform(({ atom, args }) => ({
    atom,
    expressions: args,
  }))
).describe('or')

export const and: z.ZodType<Lang['and']> = z.lazy(() =>
  z.object({
    atom: z.literal('and'),
    args: z.array(any_query_evidence),
  }).transform(({ atom, args }) => ({
    atom,
    expressions: args,
  }))
).describe('and')

export const any2: z.ZodType<Lang['any2']> = z.lazy(() =>
  z.object({
    atom: z.literal('any2'),
    args: z.array(any_query_evidence),
  }).transform(({ atom, args }) => ({
    atom,
    expressions: args,
  }))
).describe('any2')

export const diagnosis: z.ZodType<Lang['diagnosis']> = z.lazy(() =>
  z.object({
    atom: z.literal('diagnosis'),
    args: z.tuple([
      snomed_concept,
      validators.diagnosis_certainty,
    ]),
  }).transform(({ atom, args: [snomed_concept, certainty_qualifier] }) => ({
    atom,
    certainty_qualifier,
    snomed_concept,
  }))
).describe('diagnosis')

/*
  (taking_medication
    (medication (snomed_concept "Product containing only cetirizine" "medicinal product")
      (form (snomed_concept "Tablet" "basic dose form"))
      (strength (snomed_concept "Cetirizine" "substance") 10 "mg")
      (medication_id "0b9e4f0e-..."))
    (taken_for (snomed_concept "Seasonal allergic rhinitis" "disorder"))
    (schedule (dosage 1 "tablet") (frequency od) (duration 5 "day") (start "2026-11-01"))
    (notes "Taken at night"))

  Only the medication's concept is required. Each part after it may be given in any order, and
  once, except strength (once per active ingredient) and schedule (once per way it is taken).
  The normal form, written by inverseSExpression, gives them in the order above.

  What the strengths are per follows them when they are not per unit of presentation (a tablet):
  (per 1 "mL") for 25 mg/mL, or (per 24 "hour") for a patch's 100 mcg/24 hour.

  A brand sold as a pack of several kinds of dose gives the strengths of each, and every schedule
  says which of them it is of:
    (taking_medication
      (medication (snomed_concept "Product containing only aprepitant" "medicinal product")
        (dose "125 mg capsule" (strength (snomed_concept "Aprepitant" "substance") 125 "mg"))
        (dose "80 mg capsule" (strength (snomed_concept "Aprepitant" "substance") 80 "mg"))
        (medication_id "0b9e4f0e-..."))
      (schedule (dose "125 mg capsule") (dosage 1 "capsule") (duration 1 "day"))
      (schedule (dose "80 mg capsule") (dosage 1 "capsule") (duration 2 "day")))
*/

// Read as a number rather than a Decimal: a strength or dosage is only ever stored and displayed
const positive_number = z.union([
  z.number(),
  z.string().regex(/^(\d+(\.\d+)?|\.\d+)$/).transform(Number),
]).refine((n) => n > 0, { message: 'Expected a positive number' })

// Words separated by single spaces, as in "mg" or "oral drop"
const medication_units = z.string().max(32).regex(/^[^\s"\\]+( [^\s"\\]+)*$/, 'Expected units, as in "mg" or "tablet"')

const frequency = z.enum(keys(PrescriptionFrequencies))

const every_duration: z.ZodType<{ every: ExactTimeSpecification }> = z.object({
  atom: z.literal('every'),
  args: z.tuple([validators.positive_integer, time_unit]),
}).transform(({ args: [value, units] }) => ({ every: { value, units } }))

// (frequency bd), one of the frequencies a prescription may be written for
const frequency_part = z.object({
  atom: z.literal('frequency'),
  args: z.tuple([frequency.or(every_duration)]),
}).transform(({ args: [frequency] }) => ({ part: 'frequency' as const, frequency }))

function conceptPart<Part extends string>(part: Part) {
  return z.object({
    atom: z.literal(part),
    args: z.tuple([snomed_concept]),
  }).transform(({ args: [concept] }) => ({ part, concept }))
}

function measurementPart<Part extends string>(part: Part) {
  return z.object({
    atom: z.literal(part),
    args: z.tuple([positive_number, medication_units]),
  }).transform(({ args: [value, units] }) => ({ part, measurement: { value, units } }))
}

function textPart<Part extends string>(part: Part, text: z.ZodType<string>) {
  return z.object({
    atom: z.literal(part),
    args: z.tuple([text]),
  }).transform(({ args: [value] }) => ({ part, text: value }))
}

// The part given more than once that may only be given once, if any
function repeatedPart(parts: { part: string }[], repeatable: string[]): string | undefined {
  const seen = new Set<string>()
  for (const { part } of parts) {
    if (seen.has(part) && !repeatable.includes(part)) return part
    seen.add(part)
  }
}

// (strength (snomed_concept "Amoxicillin" "substance") 25 "mg")
const strength_part = z.object({
  atom: z.literal('strength'),
  args: z.tuple([snomed_concept, positive_number, medication_units]),
}).transform(({ args: [ingredient, value, units] }) => ({ part: 'strength' as const, strength: { value, units, ingredient } }))

// (per 1 "mL") is an amount, (per 24 "hour") a time
const per_part = z.object({
  atom: z.literal('per'),
  args: z.tuple([positive_number, medication_units]),
}).transform(({ args: [value, units] }): { part: 'per'; per: NonNullable<MedicationPer> } => {
  const time_units = time_unit.safeParse(units)
  return {
    part: 'per',
    per: time_units.success ? { type: 'time', time: { value, units: time_units.data } } : { type: 'amount', amount: { value, units } },
  }
})

const dose_description = z.string().refine((description) => !!description.trim(), 'Expected what the dose is, as in "Pink tablet"')

// (dose "Pink tablet" (strength ...) (strength ...)), one of the doses of a pack
const dose_part = z.object({
  atom: z.literal('dose'),
  args: z.tuple([dose_description, strength_part], strength_part),
}).transform(({ args: [description, ...parts] }) => ({ part: 'dose' as const, dose: { description, strengths: parts.map(({ strength }) => strength) } }))

const medication_part = z.union([
  conceptPart('form'),
  conceptPart('route'),
  strength_part,
  dose_part,
  per_part,
  textPart('medication_id', z.string().uuid()),
])

export const medication: z.ZodType<Lang['medication']> = z.lazy(() =>
  z.object({
    atom: z.literal('medication'),
    args: z.tuple([snomed_concept], medication_part),
  }).transform(({ atom, args: [snomed_concept, ...parts] }, ctx) => {
    const category = MEDICATION_CATEGORIES.find((medication_category) => medication_category === snomed_concept.category)
    if (!category) {
      ctx.addIssue({ code: 'custom', message: `A medication is a ${MEDICATION_CATEGORIES.join(', ')}, not a ${snomed_concept.category}` })
      return z.NEVER
    }
    const repeated = repeatedPart(parts, ['strength', 'dose'])
    if (repeated) {
      ctx.addIssue({ code: 'custom', message: `A medication's ${repeated} is given more than once` })
      return z.NEVER
    }
    const strengths: SingleDose['strengths'] = []
    const doses: MultiDose['doses'] = []
    let per: MedicationPer = null
    const node: Lang['medication'] = {
      atom,
      snomed_concept: { ...snomed_concept, category },
      form: null,
      route: null,
      doses: null,
      medication_id: null,
    }
    for (const part of parts) {
      switch (part.part) {
        case 'form':
        case 'route':
          node[part.part] = part.concept
          break
        case 'strength':
          strengths.push(part.strength)
          break
        case 'dose':
          doses.push(part.dose)
          break
        case 'per':
          per = part.per
          break
        case 'medication_id':
          node.medication_id = part.text
          break
      }
    }
    if (per && !strengths.length && !doses.length) {
      ctx.addIssue({ code: 'custom', message: `A medication says what its strengths are per only when it gives them` })
      return z.NEVER
    }
    if (strengths.length && doses.length) {
      ctx.addIssue({ code: 'custom', message: `A medication gives its strengths, or those of each of its doses, but not both` })
      return z.NEVER
    }
    if (doses.length && !node.medication_id) {
      ctx.addIssue({ code: 'custom', message: `Only a brand is a pack of several kinds of dose` })
      return z.NEVER
    }
    if (new Set(doses.map(({ description }) => description)).size < doses.length) {
      ctx.addIssue({ code: 'custom', message: `A medication's doses are told apart by their descriptions` })
      return z.NEVER
    }
    if (strengths.length) node.doses = { type: 'single', strengths, per }
    if (doses.length) node.doses = { type: 'multi', per, doses }
    return node
  })
).describe('medication')

const schedule_part = z.union([
  textPart('dose', dose_description),
  measurementPart('dosage'),
  frequency_part,
  z.object({
    atom: z.literal('duration'),
    args: z.tuple([validators.positive_integer, time_unit]),
  }).transform(({ args: [value, units] }) => ({ part: 'duration' as const, duration: { value, units } })),
  textPart('start', z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date, as in "2026-11-01"')),
])

const schedule = z.object({
  atom: z.literal('schedule'),
  args: z.array(schedule_part).min(1),
}).transform(({ args: parts }, ctx) => {
  const repeated = repeatedPart(parts, [])
  if (repeated) {
    ctx.addIssue({ code: 'custom', message: `A schedule's ${repeated} is given more than once` })
    return z.NEVER
  }
  const taking_schedule: TakingMedicationSchedule = { dosage: null, frequency: null, duration: null, dose_description: null, start: null }
  for (const part of parts) {
    switch (part.part) {
      case 'dose':
        taking_schedule.dose_description = part.text
        break
      case 'dosage':
        taking_schedule.dosage = part.measurement
        break
      case 'frequency':
        taking_schedule.frequency = part.frequency
        break
      case 'duration':
        taking_schedule.duration = part.duration
        break
      case 'start':
        taking_schedule.start = part.text
        break
    }
  }
  return { part: 'schedule' as const, schedule: taking_schedule }
})

const taking_medication_part = z.union([
  z.object({
    atom: z.literal('taken_for'),
    args: z.tuple([snomed_concept]),
  }).transform(({ args: [snomed_concept] }) => ({
    part: 'taken_for' as const,
    condition: { atom: 'condition' as const, snomed_concept, history: 'active' as const, possible: false, negative: false },
  })),
  schedule,
  textPart('notes', z.string().refine((notes) => !!notes.trim(), 'Expected notes')),
])

export const taking_medication: z.ZodType<Lang['taking_medication']> = z.lazy(() =>
  z.object({
    atom: z.literal('taking_medication'),
    args: z.tuple([medication], taking_medication_part),
  }).transform(({ atom, args: [medication, ...parts] }, ctx) => {
    const repeated = repeatedPart(parts, ['schedule'])
    if (repeated) {
      ctx.addIssue({ code: 'custom', message: `taking_medication's ${repeated} is given more than once` })
      return z.NEVER
    }
    const node: Lang['taking_medication'] = { atom, medication, taken_for: null, schedules: [], notes: null }
    for (const part of parts) {
      switch (part.part) {
        case 'taken_for':
          node.taken_for = part.condition
          break
        case 'schedule':
          node.schedules.push(part.schedule)
          break
        case 'notes':
          node.notes = part.text
          break
      }
    }
    const descriptions: (string | null)[] = medication.doses?.type === 'multi' ? medication.doses.doses.map(({ description }) => description) : [null]
    const of_no_dose = node.schedules.find(({ dose_description }) => !descriptions.includes(dose_description))
    if (of_no_dose) {
      const { dose_description } = of_no_dose
      ctx.addIssue({
        code: 'custom',
        message: dose_description ? `The medication has no dose "${dose_description}"` : 'Each schedule of a pack says which of its doses it is of',
      })
      return z.NEVER
    }
    return node
  })
).describe('taking_medication')

export const system_diagnosis_rule: z.ZodType<Lang['system_diagnosis_rule']> = z.lazy(() =>
  z.object({
    atom: z.literal('system_diagnosis_rule'),
    args: z.tuple([z.string(), diagnosis, ages, any_query_evidence]),
  }).transform(({ atom, args: [description, diagnosis, ages, due_to] }) => ({
    atom,
    description,
    diagnosis,
    ages,
    due_to,
  }))
).describe('system_diagnosis_rule')

const finding_site_structure: z.ZodType<Lang['snomed_concept']> = z.lazy(() =>
  z.object({
    atom: z.literal('finding_site_structure'),
    args: z.tuple([snomed_concept]),
  }).transform(({ args: [structure] }) => structure)
).describe('finding_site_structure')

// Both keep their atom so that finding_site_findings can tell the two apart in whichever
// order they are given, and leave excluding_structures out altogether when a site excludes nothing
const excluding_structures = z.lazy(() =>
  z.object({
    atom: z.literal('excluding_structures'),
    args: z.array(snomed_concept),
  }).transform(({ atom, args }) => ({ atom, snomed_concepts: args }))
).describe('excluding_structures')

const clinical_findings = z.lazy(() =>
  z.object({
    atom: z.literal('clinical_findings'),
    // positive_finding rather than clinical_finding, so that the compiled output, which
    // writes every clinical_finding back in its normal (finding ...) form, reparses
    args: z.array(positive_finding),
  }).transform(({ atom, args }) => ({ atom, findings: args }))
).describe('clinical_findings')

export const finding_site_findings: z.ZodType<Lang['finding_site_findings']> = z.lazy(() =>
  z.object({
    atom: z.literal('finding_site_findings'),
    args: z.tuple([z.string(), finding_site_structure], z.union([excluding_structures, clinical_findings])),
  }).transform(({ atom, args: [label, finding_site_structure, ...rest] }) => {
    let excluding_structures: Lang['snomed_concept'][] = []
    let clinical_findings: Lang['finding'][] | null = null
    for (const node of rest) {
      if (node.atom === 'excluding_structures') {
        assert(!excluding_structures.length, `${label} declares excluding_structures twice`)
        excluding_structures = node.snomed_concepts
      } else {
        assert(!clinical_findings, `${label} declares clinical_findings twice`)
        clinical_findings = node.findings
      }
    }
    assert(clinical_findings, `${label} declares no clinical_findings`)
    return {
      atom,
      label,
      finding_site_structure,
      excluding_structures,
      clinical_findings,
    }
  })
).describe('finding_site_findings')

export const any_rule = z.lazy(() => task.or(system_diagnosis_rule).or(system_priority_evaluation)).describe('any_rule')

export const any_query_single: z.ZodType<QueryableSingleNode> = z.lazy(() =>
  z.union([
    event,
    finding,
    no,
    evaluation,
    diagnosis,
    procedure,
    measurement,
    history,
    any_positive_condition,
    measurement_comparator,
    event_time_comparison,
    qualifier,
    exact,
    taking_medication,
  ])
).describe('any_query_single')

export const any_query_evidence: z.ZodType<QueryableEvidenceNode> = z.lazy(() =>
  z.union([
    event,
    finding,
    evaluation,
    diagnosis,
    procedure,
    measurement,
    history,
    any_positive_condition,
    no_condition,
    measurement_comparator,
    event_time_comparison,
    qualifier,
    exact,
    taking_medication,
    or,
    and,
    not,
    any2,
  ])
).describe('any_query_evidence')
