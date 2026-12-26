import { describe, it } from 'std/testing/bdd.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { parseWithSchema } from '../../shared/s_expression.ts'
import { attribute, Lang } from '../../shared/s_expression_schemas.ts'
import { AttributeGroup, medicationInFull } from '../../shared/medication_in_full.ts'

// An attribute as snomed_predefined_attributes gives it, its value a concept or a concrete value
function a(name: string, value: [string, string] | number): string {
  const value_s_expression = typeof value === 'number' ? String(value) : `(snomed_concept "${value[0]}" "${value[1]}")`
  return `(attribute (snomed_concept "${name}" "attribute") ${value_s_expression})`
}

function group(relationship_group: number, ...s_expressions: string[]): AttributeGroup {
  return { relationship_group, attributes: s_expressions.map((s) => parseWithSchema(s, attribute)) }
}

function concept(name: string, category: Lang['snomed_concept']['category']): Lang['snomed_concept'] {
  return { atom: 'snomed_concept', name, category }
}

function medication(
  snomed_concept: Lang['medication']['snomed_concept'],
  recorded: Partial<Pick<Lang['medication'], 'form' | 'route' | 'strengths' | 'per'>> = {},
): Lang['medication'] {
  return { atom: 'medication', snomed_concept, form: null, route: null, strengths: null, per: null, medication_id: null, ...recorded }
}

const AMOXICILLIN = concept('Amoxicillin', 'substance')
const CLAVULANIC_ACID = concept('Clavulanic acid', 'substance')

const ORAL_SUSPENSION_DOSE_FORM = group(
  0,
  a('Has basic dose form', ['Suspension', 'basic dose form']),
  a('Has dose form administration method', ['Swallow', 'administration method']),
  a('Has dose form intended site', ['Oral', 'intended site']),
)

const ORAL_TABLET_DOSE_FORM = group(
  0,
  a('Has basic dose form', ['Tablet', 'basic dose form']),
  a('Has dose form intended site', ['Oral', 'intended site']),
)

function amoxicillinStrength(relationship_group: number) {
  return group(
    relationship_group,
    a('Has basis of strength substance', ['Amoxicillin', 'substance']),
    a('Has precise active ingredient', ['Amoxicillin', 'substance']),
    a('Has presentation strength denominator unit', ['Tablet', 'unit of presentation']),
    a('Has presentation strength denominator value', 1),
    a('Has presentation strength numerator unit', ['milligram', 'qualifier value']),
    a('Has presentation strength numerator value', 200),
  )
}

function clavulanicAcidStrength(relationship_group: number) {
  return group(
    relationship_group,
    a('Has basis of strength substance', ['Clavulanic acid', 'substance']),
    a('Has precise active ingredient', ['Clavulanate potassium', 'substance']),
    a('Has presentation strength denominator unit', ['Tablet', 'unit of presentation']),
    a('Has presentation strength denominator value', 1),
    a('Has presentation strength numerator unit', ['milligram', 'qualifier value']),
    a('Has presentation strength numerator value', 28.5),
  )
}

const AMOXICLAV_TABLET = concept(
  'Product containing precisely amoxicillin 200 milligram and clavulanic acid (as clavulanate potassium) 28.5 milligram/1 each conventional release oral tablet',
  'clinical drug',
) as Lang['medication']['snomed_concept']

const AMOXICLAV_TABLET_GROUP_0 = group(
  0,
  a('Count of base of active ingredient', 2),
  a('Has manufactured dose form', ['Conventional release oral tablet', 'dose form']),
  a('Has unit of presentation', ['Tablet', 'unit of presentation']),
)

describe('shared/medication_in_full.ts', () => {
  it('reads a clinical drug from SNOMED: its strength, what it is per, and its dose form', () => {
    const suspension = concept(
      'Product containing precisely amoxicillin 25 milligram/1 milliliter conventional release oral suspension',
      'clinical drug',
    ) as Lang['medication']['snomed_concept']
    const in_full = medicationInFull(medication(suspension), {
      concept: [
        group(0, a('Count of base of active ingredient', 1), a('Has manufactured dose form', ['Conventional release oral suspension', 'dose form'])),
        group(
          1,
          a('Has basis of strength substance', ['Amoxicillin', 'substance']),
          a('Has concentration strength denominator unit', ['Milliliter', 'qualifier value']),
          a('Has concentration strength denominator value', 1),
          a('Has concentration strength numerator unit', ['milligram', 'qualifier value']),
          a('Has concentration strength numerator value', 25),
          a('Has precise active ingredient', ['Amoxicillin trihydrate', 'substance']),
        ),
      ],
      dose_form: ORAL_SUSPENSION_DOSE_FORM,
    }, null)
    assertEquals(in_full, {
      ingredients: ['Amoxicillin'],
      strengths: [{ value: 25, units: 'mg', ingredient: AMOXICILLIN }],
      per: { type: 'amount', amount: { value: 1, units: 'mL' } },
      form: 'Conventional release oral suspension',
      basic_dose_form: 'Suspension',
      intended_site: 'Oral',
      brand_name: null,
    })
  })

  it('pairs each strength with the ingredient of its own group, in group order, ignoring counts', () => {
    const in_full = medicationInFull(medication(AMOXICLAV_TABLET), {
      concept: [AMOXICLAV_TABLET_GROUP_0, clavulanicAcidStrength(2), amoxicillinStrength(1)],
      dose_form: ORAL_TABLET_DOSE_FORM,
    }, 'Augmentin')
    assertEquals(in_full.ingredients, ['Amoxicillin', 'Clavulanic acid'])
    assertEquals(in_full.strengths, [
      { value: 200, units: 'mg', ingredient: AMOXICILLIN },
      { value: 28.5, units: 'mg', ingredient: CLAVULANIC_ACID },
    ])
    assertEquals(in_full.per, null, 'A strength per tablet is per unit of presentation')
    assertEquals([in_full.form, in_full.basic_dose_form, in_full.intended_site], ['Conventional release oral tablet', 'Tablet', 'Oral'])
    assertEquals(in_full.brand_name, 'Augmentin')
  })

  it('names the ingredients, with their strengths, in the order the product does, whatever their groups', () => {
    const tablet = concept(
      'Product containing precisely artemether 20 milligram and lumefantrine 120 milligram/1 each conventional release oral tablet',
      'clinical drug',
    ) as Lang['medication']['snomed_concept']
    const strength = (relationship_group: number, substance: string, value: number) =>
      group(
        relationship_group,
        a('Has basis of strength substance', [substance, 'substance']),
        a('Has presentation strength denominator unit', ['Tablet', 'unit of presentation']),
        a('Has presentation strength denominator value', 1),
        a('Has presentation strength numerator unit', ['milligram', 'qualifier value']),
        a('Has presentation strength numerator value', value),
      )
    const in_full = medicationInFull(medication(tablet), {
      concept: [strength(1, 'Lumefantrine', 120), strength(2, 'Artemether', 20)],
      dose_form: null,
    }, null)
    assertEquals(in_full.ingredients, ['Artemether', 'Lumefantrine'])
    assertEquals(in_full.strengths, [
      { value: 20, units: 'mg', ingredient: concept('Artemether', 'substance') },
      { value: 120, units: 'mg', ingredient: concept('Lumefantrine', 'substance') },
    ])

    const medicinal_product = concept('Product containing only artemether and lumefantrine', 'medicinal product') as Lang[
      'medication'
    ]['snomed_concept']
    const named = medicationInFull(medication(medicinal_product), {
      concept: [group(1, a('Has active ingredient', ['Lumefantrine', 'substance'])), group(2, a('Has active ingredient', ['Artemether', 'substance']))],
      dose_form: null,
    }, null)
    assertEquals(named.ingredients, ['Artemether', 'Lumefantrine'])
  })

  it('gives a release rate per time', () => {
    const patch = concept(
      'Product containing precisely estradiol 100 microgram/24 hour prolonged-release transdermal patch',
      'clinical drug',
    ) as Lang['medication']['snomed_concept']
    const in_full = medicationInFull(medication(patch), {
      concept: [
        group(0, a('Has manufactured dose form', ['Prolonged-release transdermal patch', 'dose form'])),
        group(
          1,
          a('Has basis of strength substance', ['Estradiol', 'substance']),
          a('Has presentation strength denominator unit', ['hour', 'qualifier value']),
          a('Has presentation strength denominator value', 24),
          a('Has presentation strength numerator unit', ['microgram', 'qualifier value']),
          a('Has presentation strength numerator value', 100),
        ),
      ],
      dose_form: null,
    }, null)
    assertEquals(in_full.strengths, [{ value: 100, units: 'mcg', ingredient: concept('Estradiol', 'substance') }])
    assertEquals(in_full.per, { type: 'time', time: { value: 24, units: 'hour' } })
  })

  it('names the active ingredients of a medicinal product, and shows a generic dose form as its route', () => {
    const oral_amoxicillin = concept('Product containing only amoxicillin in oral dose form', 'medicinal product form') as Lang[
      'medication'
    ]['snomed_concept']
    const in_full = medicationInFull(medication(oral_amoxicillin), {
      concept: [
        group(0, a('Has manufactured dose form', ['Oral dose form', 'dose form'])),
        group(1, a('Has active ingredient', ['Amoxicillin', 'substance'])),
      ],
      dose_form: group(0, a('Has dose form intended site', ['Oral', 'intended site'])),
    }, null)
    assertEquals(in_full, {
      ingredients: ['Amoxicillin'],
      strengths: null,
      per: null,
      form: 'oral',
      basic_dose_form: null,
      intended_site: 'Oral',
      brand_name: null,
    })
  })

  it('names no intended site when the dose form is for more than one, as ear and eye drops are', () => {
    const drops = concept(
      'Product containing precisely chloramphenicol 10 milligram/1 milliliter and dexamethasone sodium phosphate 1 milligram/1 milliliter conventional release ear and eye drops',
      'clinical drug',
    ) as Lang['medication']['snomed_concept']
    const ear_and_eye_drops = group(
      0,
      a('Has dose form administration method', ['Instill', 'administration method']),
      a('Has dose form intended site', ['Ocular', 'intended site']),
      a('Has dose form intended site', ['Otic', 'intended site']),
    )
    const concept_groups = [group(0, a('Has manufactured dose form', ['Conventional release ear and eye drops', 'dose form']))]

    const in_full = medicationInFull(medication(drops), { concept: concept_groups, dose_form: ear_and_eye_drops }, null)
    assertEquals([in_full.form, in_full.basic_dose_form, in_full.intended_site], ['Conventional release ear and eye drops', null, null])

    const for_the_eye = medicationInFull(medication(drops, { route: concept('Ocular', 'intended site') }), {
      concept: concept_groups,
      dose_form: ear_and_eye_drops,
    }, null)
    assertEquals(for_the_eye.intended_site, 'Ocular')
  })

  it('uses what was recorded over what SNOMED says', () => {
    const cetirizine = concept('Product containing only cetirizine', 'medicinal product') as Lang['medication']['snomed_concept']
    const in_full = medicationInFull(
      medication(cetirizine, {
        form: concept('Tablet', 'basic dose form'),
        route: concept('Oral', 'intended site'),
        strengths: [{ value: 10, units: 'mg', ingredient: concept('Cetirizine', 'substance') }],
      }),
      { concept: [group(1, a('Has active ingredient', ['Cetirizine', 'substance']))], dose_form: null },
      null,
    )
    assertEquals(in_full, {
      ingredients: ['Cetirizine'],
      strengths: [{ value: 10, units: 'mg', ingredient: concept('Cetirizine', 'substance') }],
      per: null,
      form: 'Tablet',
      basic_dose_form: 'Tablet',
      intended_site: 'Oral',
      brand_name: null,
    })
  })
})
