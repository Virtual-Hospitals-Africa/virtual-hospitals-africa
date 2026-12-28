import { assert } from 'std/assert/assert.ts'
import compact from '../util/compact.ts'
import { AnyNode, EventValue, Lang, MedicationPer, MedicationStrength, TakingMedicationSchedule } from './s_expression_schemas.ts'
import { AgeDetermination } from '../types.ts'
import { ALLERGIC_CONDITION, ATTRIBUTE, PATIENT_MANAGEMENT_PROCEDURE, PROCEDURE, TIME_OF_ONSET } from './snomed_concepts.ts'
import assertLength from '../util/assertLength.ts'

// TODO: come back to this idea maybe.
// As it stands two s_expressions could refer to the same snomed concept,
// but if one uses id and the other uses name/category they won't match exactly
// function lookupSnomedConceptById(node: Lang['snomed_concept'])

// An attribute's value that is a concept, rather than an event or a number (a concrete value)
export function isSnomedConceptValue(value: Lang['attribute']['value']): value is Lang['snomed_concept'] {
  return typeof value === 'object' && value.atom === 'snomed_concept'
}

function isEventValue(
  value: Lang['snomed_concept'] | EventValue,
): value is EventValue {
  return value.atom === 'event'
}

function snomedConceptToString(node: Lang['snomed_concept']): string {
  return `(snomed_concept "${node.name}" "${node.category}")`
}

function quoted(str: string): string {
  assert(str, `attempting to enquote falsy value ${str}`)
  return `"${str}"`
}

// Any text, as free-text notes, escaped as the s-expression parser reads it back
export function quotedText(str: string): string {
  return `"${str.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n')}"`
}

function medicationToString(node: Lang['medication']): string {
  const parts = compact([
    snomedConceptToString(node.snomed_concept),
    node.form && `(form ${snomedConceptToString(node.form)})`,
    node.route && `(route ${snomedConceptToString(node.route)})`,
    ...(node.doses?.type === 'single' ? node.doses.strengths.map(strengthToString) : []),
    ...(node.doses?.type === 'multi'
      ? node.doses.doses.map(({ description, strengths }) => `(dose ${[quotedText(description), ...strengths.map(strengthToString)].join(' ')})`)
      : []),
    node.doses?.per && perToString(node.doses.per),
    node.medication_id && `(medication_id ${quotedText(node.medication_id)})`,
  ])
  return `(medication ${parts.join(' ')})`
}

function strengthToString({ ingredient, value, units }: MedicationStrength): string {
  return `(strength ${snomedConceptToString(ingredient)} ${value} ${quotedText(units)})`
}

function perToString(per: NonNullable<MedicationPer>): string {
  const { value, units } = per.type === 'amount' ? per.amount : per.time
  return `(per ${value} ${quotedText(units)})`
}

function scheduleToString({ dose_description, dosage, frequency, duration, start }: TakingMedicationSchedule): string {
  const parts = compact([
    dose_description && `(dose ${quotedText(dose_description)})`,
    dosage && `(dosage ${dosage.value} ${quotedText(dosage.units)})`,
    frequency && `(frequency ${typeof frequency === 'string' ? frequency : `(every ${frequency.every.value} ${quotedText(frequency.every.units)})`})`,
    duration && `(duration ${duration.value} ${quotedText(duration.units)})`,
    start && `(start ${quotedText(start)})`,
  ])
  assert(parts.length, 'A schedule says at least one of its dose, dosage, frequency, duration or start')
  return `(schedule ${parts.join(' ')})`
}

function ages(node: { ages: AgeDetermination[] }) {
  return node.ages.length === 1 ? quoted(node.ages[0]) : `(ages ${node.ages.map(quoted).join(' ')})`
}

// TODO port this to https://zod.dev/codecs
export function inverseSExpression(node: AnyNode): string {
  switch (node.atom) {
    case 'snomed_concept':
      return snomedConceptToString(node)

    case 'finding': {
      if (node.existence === 'No') {
        return `(no ${inverseSExpression({ ...node, existence: 'Yes', value_snomed_concept: null })})`
      }
      if (node.specific_snomed_concept && node.specific_snomed_concept.name === ALLERGIC_CONDITION.name) {
        if (node.attributes.length) {
          assertLength(node.attributes, 1)
          const allergen = node.attributes[0].value
          assert(isSnomedConceptValue(allergen))
          return `(allergy ${inverseSExpression(allergen)})`
        }
        return `(allergy)`
      }
      const parts: string[] = ['finding']
      if (node.root_snomed_concept) {
        parts.push(snomedConceptToString(node.root_snomed_concept))
      }
      if (node.specific_snomed_concept) {
        parts.push(snomedConceptToString(node.specific_snomed_concept))
      }
      if (node.value_snomed_concept) {
        parts.push(snomedConceptToString(node.value_snomed_concept))
      }
      for (const attr of node.attributes) parts.push(inverseSExpression(attr))
      for (const qual of node.qualifiers) parts.push(inverseSExpression(qual))
      for (const excluding of node.excluding) parts.push(inverseSExpression(excluding))
      const finding_s_expression = `(${parts.join(' ')})`
      // There is no (active (finding …)), so a finding that is not this encounter's prints as (history …), as it did when history was a boolean
      return node.history !== 'this_encounter' ? `(history ${finding_s_expression})` : finding_s_expression
    }

    case 'attribute': {
      const { value } = node
      assert(value != null)
      // Event-type attribute
      if (typeof value !== 'number' && isEventValue(value)) {
        return `(event ${snomedConceptToString(node.specific_snomed_concept)} "${value.datetime}")`
      }
      // Regular attribute
      const parts: string[] = ['attribute']
      if (node.root_snomed_concept.name !== ATTRIBUTE.name) {
        parts.push(snomedConceptToString(node.root_snomed_concept))
      }
      parts.push(snomedConceptToString(node.specific_snomed_concept))
      // A concrete value, as SNOMED gives a strength, is a bare number
      parts.push(typeof value === 'number' ? String(value) : snomedConceptToString(value))
      return `(${parts.join(' ')})`
    }

    case 'qualifier': {
      const parts: string[] = [
        'qualifier',
        snomedConceptToString(node.specific_snomed_concept),
      ]
      for (const qual of node.qualifiers) parts.push(inverseSExpression(qual))
      return `(${parts.join(' ')})`
    }

    case 'link': {
      return '(' + compact(['link', quoted(node.title), quoted(node.href), node.thumbnail_href && quoted(node.thumbnail_href)]).join(' ') + ')'
    }

    case 'procedure': {
      if (Array.isArray(node.value)) {
        const atom = node.value[0].atom === 'measurement' ? 'measure' : 'check_for'
        const parts: string[] = [atom, ...node.value.map(inverseSExpression)]
        return `(${parts.join(' ')})`
      }
      if (node.specific_snomed_concept && node.specific_snomed_concept.name === PATIENT_MANAGEMENT_PROCEDURE.name) {
        assert(node.root_snomed_concept)
        assert(node.root_snomed_concept.name === PROCEDURE.name)
        assert(node.value)
        assert(node.value.atom === 'snomed_concept')
        const parts = ['manage', inverseSExpression(node.value)]
        for (const permission of node.permissions ?? []) {
          let permission_string = `(${permission.type} (role ${permission.role})`
          if (permission.specialty) permission_string += ` (specialty "${permission.specialty}")`
          permission_string += ')'
          parts.push(permission_string)
        }
        return `(${parts.join(' ')})`
      }

      const parts: string[] = ['procedure']
      if (node.root_snomed_concept) {
        parts.push(snomedConceptToString(node.root_snomed_concept))
      }
      if (node.specific_snomed_concept) {
        parts.push(snomedConceptToString(node.specific_snomed_concept))
      }
      if (node.value) {
        parts.push(inverseSExpression(node.value))
      }
      for (const attr of node.attributes) parts.push(inverseSExpression(attr))
      for (const qual of node.qualifiers) parts.push(inverseSExpression(qual))
      return `(${parts.join(' ')})`
    }

    case 'evaluation': {
      const parts: string[] = ['evaluation']
      if (node.root_snomed_concept) {
        parts.push(snomedConceptToString(node.root_snomed_concept))
      }
      if (node.specific_snomed_concept) {
        parts.push(snomedConceptToString(node.specific_snomed_concept))
      }
      if (node.value_snomed_concept) {
        parts.push(snomedConceptToString(node.value_snomed_concept))
      }
      for (const attr of node.attributes) parts.push(inverseSExpression(attr))
      for (const qual of node.qualifiers) parts.push(inverseSExpression(qual))
      if (node.evaluates) parts.push(inverseSExpression(node.evaluates))
      return `(${parts.join(' ')})`
    }

    case 'evaluates': {
      return `(evaluates ${inverseSExpression(node.expression)})`
    }

    case 'measurement': {
      return `(measurement ${snomedConceptToString(node.snomed_concept)} ${node.units})`
    }

    case 'condition': {
      const parts: string[] = [snomedConceptToString(node.snomed_concept)]
      if (node.possible) parts.push('possible')
      const condition = `(condition ${parts.join(' ')})`
      const with_history = (() => {
        switch (node.history) {
          case 'active':
            return `(active ${condition})`
          case 'ever':
            return `(history ${condition})`
          case 'this_encounter':
            return condition
          default: {
            const _exhaustive: never = node
            // deno-lint-ignore no-explicit-any
            throw new Error(`Unknown history type: ${(_exhaustive as any).history}`)
          }
        }
      })()
      // (no (active (condition X))) and (no (history (condition X))) parse back to the negative node
      return node.negative ? `(no ${with_history})` : with_history
    }

    case 'timestamp_of_event': {
      if (node.event_snomed_concept.name === TIME_OF_ONSET.name) {
        return `(onset ${inverseSExpression(node.subject)})`
      }
      return `(timestamp_of_event ${snomedConceptToString(node.event_snomed_concept)} ${inverseSExpression(node.subject)})`
    }

    case 'time_ago': {
      return `(time_ago ${node.value} ${node.units})`
    }

    case 'excluding': {
      return `(excluding ${inverseSExpression(node.finding)})`
    }

    case '>':
    case '<':
    case '>=':
    case '<=':
    case '=': {
      if (node.type === 'measurement') {
        return `(${node.atom} ${inverseSExpression(node.measurement)} ${node.value})`
      }
      return `(${node.atom} ${inverseSExpression(node.timestamp_of_event)} (time_ago ${node.duration.value} ${node.duration.units}))`
    }

    case 'not': {
      return `(not ${inverseSExpression(node.expression)})`
    }

    case 'and': {
      const parts = node.expressions.map(inverseSExpression)
      return `(and ${parts.join(' ')})`
    }

    case 'or': {
      const parts = node.expressions.map(inverseSExpression)
      return `(or ${parts.join(' ')})`
    }

    case 'any2': {
      const parts = node.expressions.map(inverseSExpression)
      return `(any2 ${parts.join(' ')})`
    }

    case 'task': {
      return `(task ${quoted(node.description)} ${ages(node)} ${inverseSExpression(node.due_to)} ${inverseSExpression(node.to_be_done)}${
        node.rules_out_diagnosis ? ` ${quoted('rules_out_diagnosis')}` : ''
      })`
    }

    case 'system_priority_evaluation': {
      return `(system_priority_evaluation ${quoted(node.description)} ${ages(node)} ${quoted(node.priority)} ${inverseSExpression(node.due_to)})`
    }

    case 'diagnosis': {
      return `(diagnosis ${snomedConceptToString(node.snomed_concept)} ${node.certainty_qualifier})`
    }

    case 'medication': {
      return medicationToString(node)
    }

    case 'taking_medication': {
      const parts = compact([
        medicationToString(node.medication),
        node.taken_for && `(taken_for ${snomedConceptToString(node.taken_for.snomed_concept)})`,
        ...node.schedules.map(scheduleToString),
        node.notes && `(notes ${quotedText(node.notes)})`,
      ])
      return `(taking_medication ${parts.join(' ')})`
    }

    case 'system_diagnosis_rule': {
      return `(system_diagnosis_rule ${quoted(node.description)} ${inverseSExpression(node.diagnosis)} ${ages(node)} ${inverseSExpression(node.due_to)})`
    }

    case 'finding_site_findings': {
      const parts: string[] = [
        'finding_site_findings',
        quoted(node.label),
        `(finding_site_structure ${snomedConceptToString(node.finding_site_structure)})`,
      ]
      if (node.excluding_structures.length) {
        parts.push(`(excluding_structures ${node.excluding_structures.map(snomedConceptToString).join(' ')})`)
      }
      parts.push(`(clinical_findings ${node.clinical_findings.map(inverseSExpression).join(' ')})`)
      return `(${parts.join(' ')})`
    }

    default: {
      const _exhaustive: never = node
      throw new Error(`Unknown node type: ${(_exhaustive as AnyNode).atom}`)
    }
  }
}

export function inverseSExpressions(nodes: AnyNode[]): string {
  return `(${nodes.map(inverseSExpression).join(' ')})`
}
