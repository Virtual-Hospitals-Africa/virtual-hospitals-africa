import { assert } from 'std/assert/assert.ts'
import { assertEquals } from 'std/assert/assert_equals.ts'
import { afterAll, describe, it } from 'std/testing/bdd.ts'
import { parseMedicationSouthAfrica, parseSouthAfricaIngredient, SouthAfricaMedicationRow } from '../../db/seed/defs/inventory_medication/south_africa.ts'
import { ParsedMedication } from '../../db/seed/defs/inventory_medication/shared.ts'
import { parseMedicationZimbabwe } from '../../db/seed/defs/inventory_medication/zimbabwe.ts'
import {
  leftOutTsv,
  withoutAnimalMedicines,
  withoutLikelyMistypes,
  withoutSharedRegistrationNumbers,
  withoutUnknownStrengths,
} from '../../db/seed/defs/inventory_medication/left_out.ts'
import { LIKELY_MISTYPES } from '../../db/seed/defs/inventory_medication/likely_mistypes.ts'
import { lookupDrugIngredientSnomedConceptIds, performLookups } from '../../db/seed/defs/inventory_medication/lookup.ts'
import { KNOWN_AS, namesOfIngredient } from '../../db/seed/defs/inventory_medication/ingredient_names.ts'
import db from '../../db/db.ts'

import {
  MICROGRAM,
  MILLIGRAM,
  MILLILITER,
  PRODUCT_CONTAINING_PRECISELY_NALBUPHINE_HYDROCHLORIDE_10_MILLIGRAM_1_MILLILITER_CONVENTIONAL_RELEASE_SOLUTION_FOR_INJECTION,
} from '../../shared/snomed_concepts.ts'
import { assertMatches } from '../../util/assertMatches.ts'
import parseJSON from '../../util/parseJSON.ts'
import uniq from '../../util/uniq.ts'

describe('seed', () => {
  afterAll(() => db.destroy())

  const xylotox_row: SouthAfricaMedicationRow = {
    'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1inEJGjaWEUbmZ_YmkSS4ExBmQKh1QdXx7TJDbgundeR_RIjhcO0R-bMaXfDcKqP38RzFowDp9QppubyK1IYGV6DmwVbBI1j3TUTNqRLHfKYw',
    'applicantName': 'Adcock Ingram Limited',
    'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1igvAmebLTkdf3EsnaTXQctO_JB0hUrv7_BIrbUfvxs9I1DlLFkxlhM1Prjs07xqab5xD0Jlk149uvN9LiMvbuyHbq24At7Zb6FYOxh-cD4HQ',
    'application_no': 'P0170',
    'licence_no': 'P/4/170',
    'productName': 'XYLOTOX E80-A',
    'status': 'Registered',
    'expiryDate': '1900/01/01',
    'reg_date': '1982/02/07',
    'ingredient': 'EACH 1 ml SOLUTION CONTAINS :ADRENALINE 12,5 ug, LIDOCAINE HYDROCHLORIDE 20 mg',
    'therapeutic_area': null,
    'api': 'ADRENALINE, LIDOCAINE HYDROCHLORIDE',
  }

  const xylotox_parsed: ParsedMedication = {
    'form': 'SOLUTION',
    'routes': ['INJECTION', 'ORAL', 'INHALATION', 'TOPICAL'],
    'doses': [
      {
        'value': '1',
        'units': 'ML',
        'form': 'SOLUTION',
        'ingredients': [
          { 'name': 'ADRENALINE', 'strength': { 'value': '12.5', 'units': 'UG' } },
          { 'name': 'LIDOCAINE HYDROCHLORIDE', 'strength': { 'value': '20', 'units': 'MG' } },
        ],
      },
    ],
    'country': 'ZA',
    'trade_name': 'XYLOTOX E80-A',
    'registration_no': 'P/4/170',
    'applicant_name': 'Adcock Ingram Limited',
    'manufacturers': 'Adcock Ingram Limited',
  }

  it('parses multi-ingredient string with EQUIVALENT TO', () => {
    const parsed = parseSouthAfricaIngredient('AMLODIPINE BESILATE EQUIVALENT TO AMLODIPINE 10,0 MG VALSARTAN 320,0 MG HYDROCHLOROTHIAZIDE 25,0 MG')
    assertEquals(parsed, [
      { name: 'AMLODIPINE BESILATE', equivalent_to: 'AMLODIPINE', strength: { value: '10,0', units: 'MG' } },
      { name: 'VALSARTAN', strength: { value: '320,0', units: 'MG' } },
      { name: 'HYDROCHLOROTHIAZIDE', strength: { value: '25,0', units: 'MG' } },
    ])
  })

  it('retains parentheticals', () => {
    const parsed = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1iLzzntxvJcZ4IXYKUVajx8gN_bLAQs8A404TGjnxKZJAOTer5k1h1SBgO3l0PZNF02V8fRf0IzII-ihawfCMoTbCRihVZfL_QEsHxVFfkBcw',
      'applicantName': 'THE DENTAL WAREHOUSE (PTY) LTD',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jCa1J4gMt3ddBx__oQTkoY54xmmfG5K2B9D3R8WWJc-BzaRvYESpElF5hbheVdrBGTas8Mli3pue_KR6ru9SjLUARTFaL_jzl5F3lr2zfSCQ',
      'application_no': 'X0881',
      'licence_no': 'X0881',
      'productName': 'XYLONOR GEL',
      'status': 'Old Medicine',
      'expiryDate': '1998/10/14',
      'reg_date': '1993/10/14',
      'ingredient': 'Each 100 g  Gel contains: Lidocaine (lignocaine) 5g, Cetrimide 0,15 g',
      'therapeutic_area': null,
      'api': 'None',
    })
    assertEquals(parsed, {
      'form': 'GEL',
      'routes': ['TOPICAL'],
      'doses': [
        {
          'value': '100',
          'units': 'G',
          'form': 'GEL',
          'ingredients': [
            { 'name': 'LIDOCAINE (LIGNOCAINE)', 'strength': { 'value': '5', 'units': 'G' } },
            { 'name': 'CETRIMIDE', 'strength': { 'value': '0.15', 'units': 'G' } },
          ],
        },
      ],
      'country': 'ZA',
      'trade_name': 'XYLONOR GEL',
      'registration_no': 'X0881',
      'applicant_name': 'THE DENTAL WAREHOUSE (PTY) LTD',
      'manufacturers': 'THE DENTAL WAREHOUSE (PTY) LTD',
    })
  })

  it('parses xylotox', () => {
    assertEquals(parseMedicationSouthAfrica(xylotox_row), xylotox_parsed)
  })

  it('determines that xylotox is a |Product containing only epinephrine and lidocaine (medicinal product)|', async () => {
    const [medication] = await performLookups(db, [xylotox_parsed], { write_failure_files: false })
    const medicinal_product = await db.selectFrom('snomed_inferred_canonical_name_and_category').selectAll().where('id', '=', medication.snomed_concept_id)
      .executeTakeFirst()
    assertEquals(medication, {
      'form': 'SOLUTION',
      'routes': ['INJECTION', 'ORAL', 'INHALATION', 'TOPICAL'],
      'doses': [
        {
          'value': '1',
          'units': 'ML',
          'form': 'SOLUTION',
          'ingredients': [
            {
              'name': 'ADRENALINE',
              'strength': { 'value': '12.5', 'units': 'UG' },
              'snomed_concept_id': '387362001',
            },
            {
              'name': 'LIDOCAINE HYDROCHLORIDE',
              'strength': { 'value': '20', 'units': 'MG' },
              'snomed_concept_id': '61773008',
            },
          ],
        },
      ],
      'country': 'ZA',
      'trade_name': 'XYLOTOX E80-A',
      'registration_no': 'P/4/170',
      'applicant_name': 'Adcock Ingram Limited',
      'manufacturers': 'Adcock Ingram Limited',
      'snomed_concept_id': '775788003',
      // Product containing precisely epinephrine 12.5 microgram/1 milliliter and lidocaine hydrochloride 20 milligram/1 milliliter conventional release solution for injection
      'clinical_drug_id': '784976006',
      'ingredients_of_doses': [[
        {
          'substance_id': '387362001',
          'basis_of_strength_substance_id': '387362001',
          'strength': { numerator_value: 12.5, numerator_unit_id: MICROGRAM.id, denominator_value: 1, denominator_unit_id: MILLILITER.id },
        },
        {
          'substance_id': '61773008',
          'basis_of_strength_substance_id': '61773008',
          'strength': { numerator_value: 20, numerator_unit_id: MILLIGRAM.id, denominator_value: 1, denominator_unit_id: MILLILITER.id },
        },
      ]],
    })
    assertEquals(medicinal_product, {
      'id': '775788003',
      'description_id': '3731735019',
      'language_code': 'en',
      'name': 'Product containing only epinephrine and lidocaine',
      'category': 'medicinal product',
    })
  })

  it('can find medicinal products with exact dosages', async () => {
    const parsed = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hS-uDRI2akXX3Cr19cgn5lhvqAaut7G6NjuxEHSbe9k4LGO3nTxq41iCZvSF1WFaar_7iBIS7kQkmV4zRxTzpSCJzrPZsChTsWOPFq3rNcvg',
      'applicantName': 'Ascendis Pharma (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1ji-IRjSHqcWN4wVgDCqLG3haydM-7NkRQc1s4_BJqomVqU6IaR1bn2NHwTBRkK-SnuwNMFRk7RK7pZtnFw_GOdOmELPmdqdT734foim0YGwQ',
      'application_no': '510361.36',
      'licence_no': '51/2.9/0361.360',
      'productName': 'NALBUPHINE HYDROCHLORIDE DIHYDRATE EQUIVALENT TO NALBUPHINE HYDROCHLORIDE ANHYDROUS 10,0 mg',
      'status': 'Registered',
      'expiryDate': '1900/01/01',
      'reg_date': '2022/09/20',
      'ingredient': 'Each 1,0 ml contains NALBUPHINE HYDROCHLORIDE DIHYDRATE EQUIVALENT TO NALBUPHINE HYDROCHLORIDE ANHYDROUS 10.0 mg',
      'therapeutic_area': null,
      'api': 'None',
    })

    const [medication] = await performLookups(db, [parsed], { write_failure_files: false })

    assertEquals(
      medication.clinical_drug_id,
      PRODUCT_CONTAINING_PRECISELY_NALBUPHINE_HYDROCHLORIDE_10_MILLIGRAM_1_MILLILITER_CONVENTIONAL_RELEASE_SOLUTION_FOR_INJECTION.id,
    )

    const medicinal_product = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', '=', medication.snomed_concept_id)
      .selectAll()
      .executeTakeFirst()

    assertEquals(medicinal_product?.name, 'Product containing only nalbuphine', 'A medication is always recorded as its medicinal product')
  })

  it('records no clinical drug when several fit, as when the salt is not labelled', async () => {
    const parsed = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1imToKgg4tm4bSxtMk1ZZLsdrEEiLunbnaZVPiXHSDp6BjRARWvqvsnRuKEZA-LwwfDoxX-0jt1LCaw_OEN1IM-WP88eUAs83IvqjJxemzrvg',
      'applicantName': 'GlaxoSmithKline South Africa (Pty) Limited',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1iYw25aXsWaUni1V4YloI0W_TIxGOn2oIKSqtIrOv6g2fFbR9psXLd3Wfq5g1BcTg9u6EgXwVzwhhFg2QWEvwOl-SQSJvsn3CoAdb_4lZ7sGg',
      'application_no': 'A390030',
      'licence_no': 'A39/20.2.8/0030',
      'productName': 'KIVEXA',
      'status': 'Registered',
      'expiryDate': '1900/01/01',
      'reg_date': '2005/09/23',
      'ingredient': 'EACH TABLET CONTAINS \nABACAVIR 600,0 mg\nLAMIVUDINE 300,0 mg',
      'therapeutic_area': null,
      'api': 'None',
    })

    // SNOMED has abacavir and lamivudine 600/300 mg tablets as abacavir sulfate and as abacavir hydrochloride
    const [medication] = await performLookups(db, [parsed], { write_failure_files: false })

    assertEquals(medication.clinical_drug_id, null)
    const medicinal_product = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', '=', medication.snomed_concept_id)
      .select('name')
      .executeTakeFirst()
    assertEquals(medicinal_product?.name, 'Product containing only abacavir and lamivudine')
  })

  it('can find medicinal products with exact dosages', async () => {
    const parsed = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1gu9yg3CcnADvzOvfD0-cV47sVPHnSfj4iXAjcV8HyhBljC6h0-lj-3cf3uHxqmMFvXJiZvv9mW8vb_yJXn68wAlfMdP6kV51YKoqVPz7OTlg',
      'applicantName': 'Viatris Healthcare (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1gfQxIekkmmVlFTqLVKQD1MVjZiZaE9dDm0gVlfl5OKJtY3_-r169Tc7N2HqvpVYbks8RGe-rUJsDmhmYc1KGmMZxj-Mm4b4WIhXM9vcOGV6Q',
      'application_no': '380278',
      'licence_no': '38/5.1/0278',
      'productName': 'EPIPEN JUNIOR AUTO-INJECTOR',
      'status': 'Registered',
      'expiryDate': '1900/01/01',
      'reg_date': '2006/07/07',
      'ingredient': 'EACH 0,3 ml SOLUTION CONTAINS \nADRENALINE 0,15 mg',
      'therapeutic_area': null,
      'api': 'None',
    })

    console.log(parsed.doses[0])

    const [medication] = await performLookups(db, [parsed], { write_failure_files: false })

    console.log(medication)

    const medicinal_product = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', '=', medication.snomed_concept_id)
      .selectAll()
      .executeTakeFirst()

    assertEquals(medicinal_product?.name, 'Product containing only epinephrine')

    // 0,15 mg per 0,3 ml is SNOMED's 500 microgram per 1 milliliter
    assert(medication.clinical_drug_id, 'Expected the clinical drug to be known precisely')
    const clinical_drug = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', '=', medication.clinical_drug_id)
      .select('name')
      .executeTakeFirst()
    assertEquals(clinical_drug, { name: 'Product containing precisely epinephrine 500 microgram/1 milliliter conventional release solution for injection' })
  })

  it('can find albumin human', async () => {
    const parsed = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jm3KWKo6meVLZSOJjPPPUWh1rOOVH27l5pIPI7-vedQ8nDpsfYfAqerkkjyBxU9EHkT17mgMJESm4DrbUXjuHyKq2JgqpcA1Wk_klOJ9yKvw',
      'applicantName': 'Octapharma South Africa (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1ivaAn--n-IEAOhO33r72SnTIxssKMeyp43jRgguEj_sOxY1AMXu9gUpiywtDVnvkdFZSoANuwk4c9ewWafPOdt_N4YZIZlqro2DKiKNsNXTw',
      'application_no': '360057',
      'licence_no': '36/30.3/0057',
      'productName': 'ALBUMIN HUMAN 20 % OCTAPHARMA',
      'status': 'Registered',
      'expiryDate': '1900/01/01',
      'reg_date': '2007/04/13',
      'ingredient': 'EACH 1000,0 ml SOLUTION CONTAINS \nALBUMIN 200,0 g',
      'therapeutic_area': null,
      'api': 'None',
    })

    const [medication] = await performLookups(db, [parsed], { write_failure_files: false })

    const medicinal_product = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', '=', medication.snomed_concept_id)
      .selectAll()
      .executeTakeFirst()

    assertEquals(medicinal_product?.name, 'Product containing only albumin human')
  })

  it('can parse an ingredient field with multiple ingredients', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hBYLhRL_D0XBZ4vL8VFCEVMVr8fnBmoLF414vRPTs4r9EjzKi6zOrDYM-NUxO9J3ctu35uOb6J9LCMvGP_pZdsHXkD7o8jY2hbb1Mn1WPq0g',
      'applicantName': 'Pharma Dynamics (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jEpRubI2Q2ta-4iLzmXIMosLyMzNcKQW0t9yvWjxDQCGRo4LSXApw-rXz_T7jdEJql8yiWKjGQn67ft6Y6l9kv6hCohl_BjCOzSmLAoz_8-Q',
      'application_no': '580140',
      'licence_no': '58/18.8/0140',
      'productName': 'RUBY PLUS',
      'status': 'Registered',
      'expiryDate': '2030/10/21',
      'reg_date': '2025/10/21',
      'ingredient': 'EACH TABLET CONTAINS: DROSPIRENONE 3,0 mg, ETHINYLESTRADIOL 0,03 mg, LEVOMEFOLATE CALCIUM 0,451 mg',
      'therapeutic_area': null,
      'api': 'DROSPIRENONE , ETHINYLESTRADIOL , LEVOMEFOLATE CALCIUM',
    })

    assertEquals(doses, [
      {
        'value': '1',
        'form': 'TABLET',
        'ingredients': [
          {
            'name': 'DROSPIRENONE',
            'strength': { 'value': '3', 'units': 'MG' },
          },
          {
            'name': 'ETHINYLESTRADIOL',
            'strength': { 'value': '0.03', 'units': 'MG' },
          },
          { 'name': 'LEVOMEFOLATE CALCIUM', 'strength': { 'value': '0.451', 'units': 'MG' } },
        ],
      },
    ])
  })

  it('can parse a partially incomplete equivalent to specification', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hTYPglcnwYTcgnvH4og0ySi5iR37LCuJQARazsMxUbTG3p6-9V9WdtRfIaE5DeH5ANMtQXdFql4wQdOHupx2WXHB6ZbO_ZgXW2U62KmLHfaQ',
      'applicantName': 'MC Pharma (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1h-WdHmw2OUKEWi1IIZpQ0gvkBncuDjF_2N3OJgolt1Zpv2CYrQ261UDAA7_MlhNcfH8B32Sjjojs5XYWoMzlDVPq8_6KZDKQc7pBmnDTmr6g',
      'application_no': '510188',
      'licence_no': '51/32.10/0188',
      'productName': 'DURAPHAT VARNISH 50mg/ml DENTAL SUSPENSION',
      'status': 'Registered',
      'expiryDate': '1900/01/01',
      'reg_date': '2022/09/20',
      'ingredient': 'Each 1 ml of suspension contains 50,0 MG SODIUM FLUORIDE EQUIVALENT TO FLUORIDE 22,6 MG',
      'therapeutic_area': null,
      'api': 'None',
    })
    assertEquals(doses, [{
      'value': '1',
      'units': 'ML',
      'form': 'SUSPENSION',
      'ingredients': [
        {
          'name': 'SODIUM FLUORIDE',
          'equivalent_to': {
            'name': 'FLUORIDE',
            'strength': {
              'value': '22.6',
              'units': 'MG',
            },
          },
          'strength': { 'value': '50', 'units': 'MG' },
        },
      ],
    }])
  })

  it('can parse a blister pack ingredient field which contains tablets of different dosages', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1i8J53oIHc-vB5E-mgoQsQYmBX5mzUWRLUXFJ3w_dkwxkFKMGazdMibsM85_GPRgr3Sug1VjqXrCbd1dE5gGA8Tc3gfVSPp_bkPiDaF2Zy04A',
      'applicantName': 'Eurolab (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hP-1Go7lD8OzXed3Wcaiwu8hl2Q2o__UXnOr5hUR86ORX75Ir-5Xrq3SEpQSg01oL1gUJ-3f3b_eUuHrVXmBKoVQRrT39s40fuiZTgPC8YJA',
      'application_no': '560064',
      'licence_no': '56/5.7.2/0064',
      'productName': 'APEMEZE COMBI PACK',
      'status': 'Registered',
      'expiryDate': '2028/11/14',
      'reg_date': '2023/11/14',
      'ingredient': 'EACH BLISTER PACK CONTAINS TWO CAPSULES, EACH CONTAINING APREPITANT 80,0 mg and ONE CAPSULE CONTAINING APREPITANT  125,0 mg',
      'therapeutic_area': null,
      'api': 'Aprepitant',
    })
    assertEquals(doses, [{
      'value': '1',
      'form': '125 MG CAPSULE',
      'ingredients': [
        { 'name': 'APREPITANT', 'strength': { 'value': '125', 'units': 'MG' } },
      ],
    }, {
      'value': '1',
      'form': '80 MG CAPSULE',
      'ingredients': [
        { 'name': 'APREPITANT', 'strength': { 'value': '80', 'units': 'MG' } },
      ],
    }])
  })

  it('can parse an ingredient field that does not start with the word "each"', () => {
    const parsed = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hcfEuMkDMez2UcZjkYvSdvZxsGbSrm38Aox0e9X7FZ9HBp4ji01XXRvLKE2UHL6K-KIp5GsAiSLg2qQl5tC-l15BJt_KkPm6v9vA5MyKZpQg',
      'applicantName': 'Adcock Ingram Limited',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1gtH5avFLzJPDRbLZdW3ot5oqGcRFUujEFxIWJEExag5SzwKJujWRfz682ZhlHaOy1mowFZPo-5Kd2uUXdaeUgKMX2vFIFpq_cB_4PRFxgc1w',
      'application_no': 'F0008',
      'licence_no': 'F/2.8/8',
      'productName': 'PROPAIN',
      'status': 'Registered',
      'expiryDate': '1900-01-01',
      'reg_date': '1974-06-05',
      'ingredient': 'TABLET\nCAFFEINE 50 MG\nCODEINE PHOSPHATE 10 MG\nDIPHENHYDRAMINE HYDROCHLORIDE 5 MG\nPARACETAMOL 400 MG',
      'therapeutic_area': null,
      'api': 'None',
    })

    assertMatches(parsed.doses, [
      {
        'value': '1',
        'form': 'TABLET',
        'ingredients': [
          {
            'name': 'CAFFEINE',
            'strength': { 'value': '50', 'units': 'MG' },
          },
          {
            'name': 'CODEINE PHOSPHATE',
            'strength': { 'value': '10', 'units': 'MG' },
          },
          {
            'name': 'DIPHENHYDRAMINE HYDROCHLORIDE',
            'strength': { 'value': '5', 'units': 'MG' },
          },
          {
            'name': 'PARACETAMOL',
            'strength': { 'value': '400', 'units': 'MG' },
          },
        ],
      },
    ])
  })

  it('parses an ingredient field with a greater than character, interpreting this as just an exact strength', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jxvyUOyxIqVtPnl2oIhZsp_LfksKyyAHFNYDrOLms0k5vhfBelVBuw_fcaZy4BOvl32zAgfWI7cDpAF3mzCzlQZOciZDKE1d2zjo78N3440g',
      'applicantName': 'Aspen SA Operations (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hhtElnsbvCO4OEvDznOtx3oerFQFh4kG_oZV3isecARJloF_r7HZ1PiYtZheM2zPAu-4IDWkkLPddp_R5ad9QOuhpf48nSonjINHSewyzkqg',
      'application_no': '59/30.2/0066',
      'licence_no': '59/30.2/0066',
      'productName': 'ROTAVIRUS VACCINE ASPEN',
      'status': 'Registered',
      'expiryDate': '2030/12/02',
      'reg_date': '2025/12/02',
      'ingredient':
        'EACH 2,0 ml DOSE CONTAINS: LIVE ATTENUATED BOVINE - HUMAN ROTAVIRUS REASSORTANT G1 ≥ 105.6 FFU REASSORTANT G2 ≥ 105.6 FFU REASSORTANT G3 ≥ 105.6 FFU REASSORTANT G4 ≥ 105.6 FFU REASSORTANT G9 ≥ 105.6 FFU',
      'therapeutic_area': null,
      'api': 'LIVE ATTENUATED BOVINE - HUMAN ROTAVIRUS REASSORTANT G1 , FFU REASSORTANT G2 , FFU REASSORTANT G3 , FFU REASSORTANT G4 , FFU REASSORTANT G9',
    })

    assertMatches(doses, [
      {
        'value': '2',
        'units': 'ML',
        'ingredients': [
          {
            'name': 'LIVE ATTENUATED BOVINE - HUMAN ROTAVIRUS REASSORTANT G1',
            'strength': { 'value': '105.6', 'units': 'FFU' },
          },
          {
            'name': 'REASSORTANT G2',
            'strength': { 'value': '105.6', 'units': 'FFU' },
          },
          {
            'name': 'REASSORTANT G3',
            'strength': { 'value': '105.6', 'units': 'FFU' },
          },
          {
            'name': 'REASSORTANT G4',
            'strength': { 'value': '105.6', 'units': 'FFU' },
          },
          {
            'name': 'REASSORTANT G9',
            'strength': { 'value': '105.6', 'units': 'FFU' },
          },
        ],
      },
    ])
  })

  it('can parse an ingredient field with an equivalent to with a different strength value', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1go7Y68fvXddzOvxSlKPV-YHZI_gPVnvPRAU8ime5HeQ-7a-V1EqFoRSC4xkzdlu_LQKzQ5ToRCuW0ZPnu75NJAwjOF42KAsDepSG2MzHtI8A',
      'applicantName': 'Hetero Drugs South Africa (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jdEruIL9Yf2nhTDC1F8HNfpYszoGSRxQPt5fzQqA3c6yRseu6UuTvjehitwHqFa4DdP6w1wXgRXr7wIcgwxh8v865JYFeHD6MmPewHn6vK0g',
      'application_no': '510202',
      'licence_no': '51/34/0202',
      'productName': 'ZOLTERO',
      'status': 'Registered',
      'expiryDate': '1900/01/01',
      'reg_date': '2022/08/30',
      'ingredient': 'Each vial with 5 ml concentrate contains 4 mg ZOLEDRONIC ACID (ANHYDROUS) EQUIVALENT TO ZOLEDRONIC ACID MONOHYDRATE 4,264 mg',
      'therapeutic_area': null,
      'api': 'None',
    })

    assertEquals(doses, [
      {
        'value': '5',
        'units': 'ML',
        'form': 'VIAL',
        'ingredients': [
          {
            'name': 'ZOLEDRONIC ACID (ANHYDROUS)',
            'strength': { 'value': '4', 'units': 'MG' },
            'equivalent_to': { 'name': 'ZOLEDRONIC ACID MONOHYDRATE', 'strength': { 'value': '4.264', 'units': 'MG' } },
          },
        ],
      },
    ])
  })

  it('handles OF in the ingredient field', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hjGuHz1LN2OpwAF5tQmzbOvA9ZKisd0e1vrIM44cO8zJZWMMXyt8tIwFhWp7wf2YGXKnE7qxfMiJGJWjhV_mNM_c7izKufQi-2MPNoUTyv2Q',
      'applicantName': 'Ranbaxy Pharmaceuticals (Pty) Ltd',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jf1D-4IUBMBLKoiZnQctYIoFEg13RY3hzu6zwHWP5psvIX5UN4yM0i-Be_CA5MHElI2xVnQRBmgOd1OAN-uJ8sZBmQa0Rv4Bc88-ManFLunA',
      'application_no': '560531',
      'licence_no': '56/20.1.1/0531',
      'productName': 'TIZEG',
      'status': 'Registered',
      'expiryDate': '2028/11/14',
      'reg_date': '2023/11/14',
      'ingredient': 'EACH 10 ml CONTAINS 50,0 mg OF TIGECYCLINE',
      'therapeutic_area': null,
      'api': 'None',
    })
    assertEquals(doses, [
      {
        'value': '10',
        'form': 'DOSE',
        'units': 'ML',
        'ingredients': [
          { 'name': 'TIGECYCLINE', 'strength': { 'value': '50', 'units': 'MG' } },
        ],
      },
    ])
  })

  it('parses a medication with no EACH', () => {
    const { doses } = parseMedicationSouthAfrica({
      'secureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1jOiDaMkMW722rhJ3040Iu9LLFkAhlEO6y2Fk7YqEFwLalQzH5Z0VXTwDKe4radslDqIUVjBU1046KcdazDCyAFANszbwElrh4FcF-9VPQ3Vg',
      'applicantName': 'GENPHARM PHARMACEUTICALS (1993) (PTY) LTD',
      'appSecureId': 'CfDJ8JZt5E2q6SJAoUYxRcwyi1hCqKdhRmdQTSiZyVM_N-maXh8a_8s5MYW8rcFPJtRLk7rt1EYiPFYVXlfoj4R3wXfaT7s4slBUvUaIpfyapV9eUfPuhT737UZ3c6_gKWS1Qg',
      'application_no': 'B0879',
      'licence_no': 'Old Medicine',
      'productName': 'CHLORPROMAJECT 25 MG',
      'status': 'Old Medicine',
      'expiryDate': '1900/01/01',
      'reg_date': '1969/11/29',
      'ingredient': '1 ML\nCHLORPROMAZINE HYDROCHLORIDE A 25 MG',
      'therapeutic_area': null,
      'api': 'None',
    })
    assertEquals(doses, [
      {
        'value': '1',
        'units': 'ML',
        'form': 'DOSE',
        'ingredients': [
          { 'name': 'CHLORPROMAZINE HYDROCHLORIDE A', 'strength': { 'value': '25', 'units': 'MG' } },
        ],
      },
    ])
  })

  describe('records the medicinal product of exactly the ingredients registered', () => {
    async function medicinalProductOf(productName: string, ingredient: string) {
      const parsed = parseMedicationSouthAfrica({ ...xylotox_row, productName, ingredient })
      const [medication] = await performLookups(db, [parsed], { write_failure_files: false })
      const medicinal_product = await db.selectFrom('snomed_inferred_canonical_name_and_category')
        .where('id', '=', medication.snomed_concept_id)
        .select('name')
        .executeTakeFirstOrThrow()
      return medicinal_product.name
    }

    it('not one of a substance SNOMED no longer says an ingredient is a modification of', async () => {
      assertEquals(
        await medicinalProductOf('RUBY', 'EACH TABLET CONTAINS \nDROSPIRENONE 3.0 mg\nETHINYLESTRADIOL 0,03 mg'),
        'Product containing only drospirenone and ethinylestradiol',
      )
    })

    it('not one of the substance an ingredient is a modification of, when there is one of the ingredient itself', async () => {
      assertEquals(
        await medicinalProductOf('BIO-CILLIN', 'EACH 1 ml SUSPENSION CONTAINS \nPROCAINE PENICILLIN 300 000 U'),
        'Product containing only procaine benzylpenicillin',
      )
    })

    it('not of daunorubicin, which SNOMED once called a doxorubicin liposome', async () => {
      assertEquals(
        await medicinalProductOf(
          'RUBEXET LIPOSOMAL 20 mg/10 ml',
          'EACH VIAL CONTAINS: DOXORUBICIN HYDROCHLORIDE IN A PEGYLATED LIPOSOMAL FORMULATION 20,0 mg',
        ),
        'Product containing only doxorubicin liposome',
      )
    })

    it('through what SNOMED used to say when that is the only way to find one', async () => {
      assertEquals(
        await medicinalProductOf('GELUSIL-S', 'TABLET\nDRIED ALUMINIUM HYDROXIDE 200 MG'),
        'Product containing only aluminium hydroxide',
      )
    })
  })

  describe('keeps every ingredient, each with its own strength', () => {
    function ingredientsOf(productName: string, ingredient: string) {
      const { doses } = parseMedicationSouthAfrica({ ...xylotox_row, productName, ingredient })
      return doses.map((dose) => dose.ingredients.map(({ name, strength }) => [name, strength?.value, strength?.units]))
    }

    it('when separated by "and"', () => {
      assertEquals(
        ingredientsOf(
          'BETACLAV S',
          'EACH 5 ML SUSPENSION CONTAINS AMOXICILLIN TRIHYDRATE EQUIVALENT TO AMOXICILLIN 125,0 mg and POTASSIUM CLAVULANATE EQUIVALENT TO CLAVULANIC ACID 31,25 mg',
        ),
        [[['AMOXICILLIN TRIHYDRATE', '125', 'MG'], ['AND POTASSIUM CLAVULANATE', '31.25', 'MG']]],
      )
    })

    it('when separated by "&"', () => {
      assertEquals(
        ingredientsOf(
          'BETACLAV SF',
          'EACH 5 ML SUSPENSION CONTAINS: AMOXICILLIN TRIHYDRATE EQUIVALENT TO AMOXICILLIN 250,0 mg & POTASSIUM CLAVULANATE EQUIVALENT TO CLAVULANIC ACID 62,5 mg',
        ),
        [[['AMOXICILLIN TRIHYDRATE', '250', 'MG'], ['POTASSIUM CLAVULANATE', '62.5', 'MG']]],
      )
      assertEquals(
        ingredientsOf('AMTELIP 80/5', 'Each Tablet contains Telmisartan 80 mg & Amlodipine (As besylate salt) 5 mg'),
        [[['TELMISARTAN', '80', 'MG'], ['AMLODIPINE (AS BESYLATE SALT)', '5', 'MG']]],
      )
    })

    it('when the line before ends in what a salt is equivalent to', () => {
      assertEquals(
        ingredientsOf('CARBILEV 25/250', 'EACH TABLET CONTAINS \nCARBIDOPA MONOHYDRATE EQUIVALENT TO 25 MG CARBIDOPA\nLEVODOPA 250 MG'),
        [[['CARBIDOPA MONOHYDRATE', '25', 'MG'], ['LEVODOPA', '250', 'MG']]],
      )
      assertEquals(
        ingredientsOf('SINEMET CR', 'EACH TABLET CONTAINS \nCARBIDOPA MONOHYDRATE EQUIVALENT TO 50 mg CARBIDOPA\nLEVODOPA 200 mg'),
        [[['CARBIDOPA MONOHYDRATE', '50', 'MG'], ['LEVODOPA', '200', 'MG']]],
      )
      assertEquals(
        ingredientsOf('MADOPAR', 'EACH TABLET CONTAINS \nBENSERAZIDE HYDROCHLORIDE EQUIVALENT TO 50 mg BENSERAZIDE\nLEVODOPA 200 mg'),
        [[['BENSERAZIDE HYDROCHLORIDE', '50', 'MG'], ['LEVODOPA', '200', 'MG']]],
      )
    })
  })

  function southAfrican(productName: string, ingredient: string) {
    return parseMedicationSouthAfrica({ ...xylotox_row, productName, ingredient })
  }

  function zimbabwean(trade_name: string, generic_name: string, strength: string, forms: string) {
    return parseMedicationZimbabwe({
      trade_name,
      generic_name,
      strength,
      forms,
      category: '',
      registration_no: trade_name,
      applicant_name: 'Applicant',
      manufacturers: 'Manufacturer',
    })
  }

  describe('leaves out', () => {
    const registeredBy = (applicantName: string, licence_no: string, productName: string, ingredient: string) =>
      parseMedicationSouthAfrica({ ...xylotox_row, applicantName, licence_no, productName, ingredient })

    const CARPROFEN = 'EACH TABLET CONTAINS CARPROFEN 25,0 mg'
    const rimadyl = registeredBy('Zoetis South Africa (Pty) Ltd', '01/3.1/1', 'RIMADYL CHEWABLE 25', CARPROFEN)
    const metacam = registeredBy(
      'Boehringer Ingelheim Animal Health South Africa (Pty) Ltd ',
      '08/3.1.2/012',
      'METACAM 5 mg/ml',
      'EACH 1,0 ml SOLUTION CONTAINS MELOXICAM 5,0 mg',
    )
    const norocarp_for_dogs = registeredBy(
      'Biotech Laboratories (Pty) Ltd',
      '02/3.1/15',
      'NOROCARP INJECTION FOR DOGS',
      'EACH 1,0 ml SOLUTION CONTAINS CARPROFEN 50,0 mg',
    )
    const norocarp = registeredBy('Biotech Laboratories (Pty) Ltd', '10/3.1.2.1/24', 'NOROCARP 75 mg TABLET', CARPROFEN)
    const barium = registeredBy(
      'Axim Pharmaceuticals (Pty) Ltd',
      '35/28/0126',
      'AXIM E-Z-CAT',
      'EACH 100,0 ml SUSPENSION CONTAINS: BARIUM SULFATE 4,8710 g',
    )

    it('medicines for animals, by who registered them or what they are named', () => {
      const { for_people, for_animals } = withoutAnimalMedicines([rimadyl, metacam, norocarp_for_dogs, barium, xylotox_parsed])
      assertEquals(for_people, [barium, xylotox_parsed])
      assertEquals(for_animals, [
        { medication: rimadyl, reason: 'For animals: registered by an animal health company' },
        { medication: metacam, reason: 'For animals: registered by an animal health company' },
        { medication: norocarp_for_dogs, reason: 'For animals: named "NOROCARP INJECTION FOR DOGS"' },
      ])
    })

    it('none for only being numbered as medicines for animals are, but says which they are', () => {
      const { for_people, for_animals, possibly_for_animals } = withoutAnimalMedicines([norocarp, barium, xylotox_parsed])
      assertEquals(for_people, [norocarp, barium, xylotox_parsed])
      assertEquals(for_animals, [])
      assertEquals(possibly_for_animals.map(({ medication }) => medication), [norocarp])
    })

    it('medications without the strength of every ingredient', async () => {
      const looked_up = await performLookups(db, [
        southAfrican('PARACETAMOL 500', 'EACH TABLET CONTAINS PARACETAMOL 500,0 mg'),
        southAfrican('PARACETAMOL', 'EACH TABLET CONTAINS PARACETAMOL'),
      ], { write_failure_files: false })
      const { with_strengths, without_strengths } = withoutUnknownStrengths(looked_up)
      assertEquals(with_strengths.map(({ trade_name }) => trade_name), ['PARACETAMOL 500'])
      assertEquals(without_strengths.map(({ medication, reason }) => [medication.trade_name, reason]), [
        ['PARACETAMOL', 'No strength could be read for PARACETAMOL'],
      ])
    })

    it('medications whose strength is per something SNOMED has no unit for, or per nothing said', async () => {
      const looked_up = await performLookups(db, [
        southAfrican('PARACETAMOL SWAB', 'EACH SWAB CONTAINS PARACETAMOL 500,0 mg'),
        zimbabwean('PARACETAMOL SYRUP', 'PARACETAMOL', '120MG', 'SYRUP; ORAL'),
      ], { write_failure_files: false })
      assertEquals(withoutUnknownStrengths(looked_up).without_strengths.map(({ medication, reason }) => [medication.trade_name, reason]), [
        ['PARACETAMOL SWAB', 'The strength is per swab, which can not be put in the units SNOMED has'],
        ['PARACETAMOL SYRUP', 'The register does not say what the strength is per'],
      ])
    })

    it('those registered under one number with different contents, but not one that is only listed twice', () => {
      const strong = { ...zimbabwean('ABISART HCTZ', 'IRBESARTAN', '300MG', 'TABLET; ORAL'), registration_no: '2018/1' }
      const weak = { ...zimbabwean('ABISART HCTZ', 'IRBESARTAN', '150MG', 'TABLET; ORAL'), registration_no: '2018/1' }
      const listed_twice = zimbabwean('NEODEXONE', 'NEOMYCIN', '5MG', 'TABLET; ORAL')
      const { with_own_number, sharing_a_number } = withoutSharedRegistrationNumbers([strong, listed_twice, weak, { ...listed_twice }])
      assertEquals(with_own_number, [listed_twice])
      assertEquals(
        sharing_a_number,
        [strong, weak].map((medication) => ({
          medication,
          reason: 'Registered under the same number as another of different contents',
        })),
      )
    })

    it('those the register of their country likely mistyped, but not one with the same number in another country', () => {
      const tenyl = registeredBy('MC Pharma (Pty) Ltd', '41/2.11/0255', 'TENYL 25 ug/h', 'EACH PATCH CONTAINS FENTANYL 4,8 g')
      const co_codamol = { ...zimbabwean('CO-CODAMOL', 'CODEINE PHOSPHATE; PARACETAMOL', '500; 8MG', 'TABLET; ORAL'), registration_no: '93/2.2/2825' }
      const elsewhere = { ...xylotox_parsed, country: 'ZW', registration_no: '41/2.11/0255' }
      const { as_meant, likely_mistyped } = withoutLikelyMistypes([tenyl, xylotox_parsed, co_codamol, elsewhere])
      assertEquals(as_meant, [xylotox_parsed, elsewhere])
      assertEquals(likely_mistyped, [
        { medication: tenyl, reason: 'Likely mistyped: fentanyl 4.8 g per patch, likely mg' },
        { medication: co_codamol, reason: 'Likely mistyped: strengths in another order than ingredients, giving codeine 500 mg' },
      ])
    })

    it('mistypes that are each on the register of their country, under that number and name', async () => {
      const za: SouthAfricaMedicationRow[] = await parseJSON('./db/resources/sahpra.json')
      const zw: { registration_no: string; trade_name: string }[] = await parseJSON('./db/resources/zimbabwe_list_of_medications.json')
      const on_register = {
        ZA: new Set(za.map(({ licence_no, productName }) => `${licence_no} ${productName}`)),
        ZW: new Set(zw.map(({ registration_no, trade_name }) => `${registration_no} ${trade_name}`)),
      }
      for (const country of ['ZA', 'ZW'] as const) {
        const listed = Object.entries(LIKELY_MISTYPES[country]).map(([registration_no, { trade_name }]) => `${registration_no} ${trade_name}`)
        assertEquals(listed.filter((mistype) => !on_register[country].has(mistype)), [])
      }
    })

    it('listing each with the wording of the register and why, on a line of its own', () => {
      const wording = 'EACH TABLET CONTAINS\n\tCARPROFEN 25,0 mg'
      assertEquals(
        leftOutTsv([{ medication: { ...rimadyl, register_says: wording }, reason: 'For animals' }]),
        'country\tregistration_no\ttrade_name\tapplicant_name\tregister_says\treason\n' +
          'ZA\t01/3.1/1\tRIMADYL CHEWABLE 25\tZoetis South Africa (Pty) Ltd\tEACH TABLET CONTAINS CARPROFEN 25,0 mg\tFor animals\n',
      )
    })
  })

  // "125 MG in 5 ML SUSPENSION", as the register states it
  function asRegistered({ doses }: ParsedMedication) {
    return doses.map(({ value, units, form, ingredients }) =>
      `${ingredients.map(({ name, strength }) => strength ? `${name} ${strength.value} ${strength.units}` : `${name} ?`).join(' + ')} in ${
        [value, units, form].filter(Boolean).join(' ')
      }`
    )
  }

  // What is recorded of each, looked up at once as indexing the clinical drugs takes a while
  async function recorded(medications: ParsedMedication[]) {
    const looked_up = await performLookups(db, medications, { write_failure_files: false })
    const concept_ids = looked_up.flatMap(({ clinical_drug_id, snomed_concept_id, ingredients_of_doses }) => [
      snomed_concept_id,
      ...(clinical_drug_id ? [clinical_drug_id] : []),
      ...ingredients_of_doses.flat().flatMap(({ strength }) => strength ? [strength.numerator_unit_id, strength.denominator_unit_id] : []),
      ...ingredients_of_doses.flat().map(({ basis_of_strength_substance_id }) => basis_of_strength_substance_id),
    ])
    const concepts = await db.selectFrom('snomed_inferred_canonical_name_and_category')
      .where('id', 'in', concept_ids)
      .select(['id', 'name'])
      .execute()
    const names = new Map(concepts.map(({ id, name }) => [String(id), name]))
    return looked_up.map(({ trade_name, snomed_concept_id, clinical_drug_id, ingredients_of_doses }) => ({
      trade_name,
      medicinal_product: names.get(snomed_concept_id),
      clinical_drug: clinical_drug_id && names.get(clinical_drug_id),
      strengths: ingredients_of_doses.flat().map(({ strength }) =>
        strength &&
        `${strength.numerator_value} ${names.get(strength.numerator_unit_id)} per ${strength.denominator_value} ${names.get(strength.denominator_unit_id)}`
      ),
      strengths_of: ingredients_of_doses.flat().map(({ basis_of_strength_substance_id }) => names.get(basis_of_strength_substance_id)),
    }))
  }

  // Of which substance each strength is: the salt, or what it is a salt of
  async function assertStrengthsOf(expected: [ParsedMedication, string[]][]) {
    const actual = await recorded(expected.map(([medication]) => medication))
    assertEquals(
      actual.map(({ trade_name, strengths_of }) => [trade_name, strengths_of]),
      expected.map(([{ trade_name }, strengths_of]) => [trade_name, strengths_of]),
    )
  }

  async function assertStrengths(expected: [ParsedMedication, (string | null)[]][]) {
    const actual = await recorded(expected.map(([medication]) => medication))
    assertEquals(
      actual.map(({ trade_name, strengths }) => [trade_name, strengths]),
      expected.map(([{ trade_name }, strengths]) => [trade_name, strengths]),
    )
  }

  describe('reads South African strengths', () => {
    it('in micrograms, however the µ is written', () => {
      assertEquals(asRegistered(southAfrican('MITHYRO 25 µg', 'EACH TABLET CONTAINS LEVOTHYROXINE SODIUM 25,0 µg')), [
        'LEVOTHYROXINE SODIUM 25 UG in 1 TABLET',
      ])
      assertEquals(
        asRegistered(southAfrican('GLENISPERA CO', 'EACH CAPSULE CONTAINS: GLYCOPYRROLATE EQUIVALENT TO GLYCOPYRRONIUM 12,5 μg ,FORMOTEROL FUMARATE 12,0 μg')),
        ['GLYCOPYRROLATE 12.5 UG + FORMOTEROL FUMARATE 12 UG in 1 CAPSULE'],
      )
      assertEquals(
        asRegistered(
          southAfrican(
            'SEREFLO 50/500 DPI',
            'EACH BLISTER CONTAINS SALMETEROL XINAFOATE EQUIVALENT TO SALMETEROL 50,0 µg FLUTICASONE PROPIONATE 500,0 µg',
          ),
        ),
        ['SALMETEROL XINAFOATE 50 UG + FLUTICASONE PROPIONATE 500 UG in 1 BLISTER'],
      )
      assertEquals(
        asRegistered(southAfrican('FOTIVDA 800 µg', 'EACH CAPSULE CONTAINS TIVOZANIB HYDROCHLORIDE EQUIVALENT TO TIVIZANIB 890, µg')),
        ['TIVOZANIB HYDROCHLORIDE 890 UG in 1 CAPSULE'],
      )
      assertEquals(asRegistered(southAfrican('OCUTRA', 'Each 1,0 ml sterile solution contains TRAVOPROST 40,0 ?g')), ['TRAVOPROST 40 UG in 1 ML SOLUTION'])
      assertEquals(
        asRegistered(southAfrican('GONAPEPTYL DAILY', 'EACH 1 ml CONTAINS:   TRIPTORELIN ACETATE 100 µg EQUIVALENT TO  TRIPTORELIN 95,6 m')),
        ['TRIPTORELIN ACETATE 100 UG in 1 ML DOSE'],
      )
    })

    it('per gram or milliliter, when that is what "each" is of', () => {
      assertEquals(
        asRegistered(southAfrican('LOCOID OINTMENT', 'EACH GRAM OINTMENT CONTAINS: HYDROCORTISONE BUTYRATE 1,0 mg')),
        ['HYDROCORTISONE BUTYRATE 1 MG in 1 G OINTMENT'],
      )
      assertEquals(
        asRegistered(southAfrican('MUPIROCIN CREAM GLENMARK', 'Each gram of cream contains MUPIROCIN CALCIUM EQUIVALENT TO MUPIROCIN FREE ACID 20,0 mg')),
        ['MUPIROCIN CALCIUM 20 MG in 1 G CREAM'],
      )
      assertEquals(asRegistered(southAfrican('DALACIN VC', 'EACH GRAM CONTAINS \nCLINDAMYCIN PHOSPHATE EQUIVALENT TO 20 mg CLINDAMYCIN')), [
        'CLINDAMYCIN PHOSPHATE 20 MG in 1 G DOSE',
      ])
      assertEquals(asRegistered(southAfrican('BRUNOMOL', 'EACH ml ELIXIR CONTAINS \nPARACETAMOL 120 mg')), ['PARACETAMOL 120 MG in 1 ML ELIXIR'])
      assertEquals(
        asRegistered(southAfrican('PARACETAMOL 10 mg/ml (100 ml) FRESENIUS', 'EACH ml OF SOLUTION CONTAINS \nPARACETAMOL 10,0 mg')),
        ['PARACETAMOL 10 MG in 1 ML SOLUTION'],
      )
      assertEquals(
        asRegistered(southAfrican('AGLATAN', 'Each Millilitre contains LATANOPROST 50,0 mcg TIMOLOL MALEATE EQUIVALENT TO TIMOLOL 5,0 mg')),
        ['LATANOPROST 50 MCG + TIMOLOL MALEATE 5 MG in 1 ML DOSE'],
      )
      assertEquals(
        asRegistered(southAfrican('VENTOLIN INJECTION', 'EACH I ML CONTAINS \nSALBUTAMOL SULPHATE EQUIVALENT TO SALBUTAMOL 0,5 mg')),
        ['SALBUTAMOL SULPHATE 0.5 MG in 1 ML DOSE'],
      )
    })

    it('stated as a concentration, as of one milliliter and not of the ampoule', () => {
      assertEquals(asRegistered(southAfrican('ATANA OPHTHALMIC SOLUTION', 'EACH 1,0 ml CONTAINS \nLATANOPROST 50,0 ug/ml')), ['LATANOPROST 50 UG in 1 ML DOSE'])
      assertEquals(asRegistered(southAfrican('FENTOCIN', 'EACH 1 ml SOLUTION CONTAINS \nOXYTOCIN (SYNTHETIC) 10 IU/ ml')), [
        'OXYTOCIN (SYNTHETIC) 10 IU in 1 ML SOLUTION',
      ])
      assertEquals(asRegistered(southAfrican('OXYTOCIN ACTIVO', 'Each ampoule contains OXYTOCIN 10,0 IU/ml')), ['OXYTOCIN 10 IU in 1 ML DOSE'])
    })

    it('in percent, and per what the percentage is of', () => {
      assertEquals(
        asRegistered(southAfrican('CLERAGLEN 0,03 %', 'EACH 1,0 g OINTMENT CONTAINS TACROLIMUS MONOHYDRATE EQUIVALENT TO TACROLIMUS 0,03 % m/m')),
        ['TACROLIMUS MONOHYDRATE 0.03 G in 100 G OINTMENT'],
      )
      assertEquals(
        asRegistered(southAfrican('LOVACIL', 'EACH LIQUER CONTAINS AMOROLFINE HYDROCHLORIDE EQUIVALENT TO AMOROLFINE 5,0 %w/v')),
        ['AMOROLFINE HYDROCHLORIDE 5 G in 100 ML LIQUER'],
      )
      // The vial is not known to hold 100 ml
      assertEquals(asRegistered(southAfrican('QUIFOL 1 % w/v INJECTION', 'EACH VIAL CONTAINS: PROPOFOL 1,0 %w/v')), ['PROPOFOL 1 G in 100 ML DOSE'])
      assertEquals(
        asRegistered(southAfrican('AIR LIQUIDE MEDICAL OXYGEN', 'EACH CONTAINER CONTAINS \nOXYGEN 99,7% v/v')),
        ['OXYGEN 99.7 ML in 100 ML DOSE'],
      )
      // Of a gas, neither by weight nor said to be by volume
      assertEquals(asRegistered(southAfrican('AFROX NITROUS OXIDE (BULK LIQUID)', 'EACH CONTAINER CONTAINS \nNITROUS OXIDE 99 %')), [
        'NITROUS OXIDE ? in 1 CONTAINER',
      ])
    })

    it('but not the end of a range, which is no strength', () => {
      assertEquals(
        asRegistered(southAfrican('SODIUM IODIDE-I-131 THERAPY CAPSULES', 'EACH CAPSULE CONTAINS \nSODIUM IODIDE (131 I) 37 -7400 MBq')),
        ['SODIUM IODIDE (131 I) 37 - ? in 1 CAPSULE'],
      )
      // Nor the volume of a percentage
      assertEquals(
        asRegistered(southAfrican('FOSTIMON 75 iu SOLVENT FOR SOLUTION FOR INJECTION', 'EACH VIAL CONTAINS \nSODIUM CHLORIDE 0,9 % 1,0 ml')),
        ['SODIUM CHLORIDE 0.9 % ? in 1 VIAL'],
      )
    })

    it('with the volume of the container, when only the trade name gives it', () => {
      assertEquals(
        asRegistered(southAfrican('AMIKACIN 500 1 g/4 ml EMCURE', 'EACH VIAL CONTAINS AMIKACIN SULPHATE EQUIVALENT TO AMIKACIN 1,0 g')),
        ['AMIKACIN SULPHATE 1 G in 4 ML VIAL'],
      )
      assertEquals(asRegistered(southAfrican('XEPLION 25 mg/0,25 ml', 'EACH PRE-FILLED SYRINGE CONTAINS \nPALIPERIDONE 25,0 mg')), [
        'PALIPERIDONE 25 MG in 0.25 ML PRE-FILLED SYRINGE',
      ])
      assertEquals(asRegistered(southAfrican('RECORMON 30 000 IU/0,6 ml', 'EACH PRE-FILLED SYRINGE CONTAINS \nEPOETIN BETA 30 000 iu')), [
        'EPOETIN BETA 30000 IU in 0.6 ML PRE-FILLED SYRINGE',
      ])
      assertEquals(
        asRegistered(
          southAfrican(
            'ZOLEDRONIC ACID 4 MG/5 ML ACCORD',
            'Each vial contains 4,264 mg ZOLEDRONIC ACID MONOHYDRATE EQUIVALENT TO ZOLEDRONIC ACID ANHYDROUS 4,0 mg',
          ),
        ),
        ['ZOLEDRONIC ACID MONOHYDRATE 4.264 MG in 5 ML VIAL'],
      )
    })

    it('without a volume, when the trade name gives a concentration or disagrees with the ingredient', () => {
      assertEquals(asRegistered(southAfrican('DEXITHERA 100 µg/ml 10 ml', 'EACH VIAL CONTAINS DEXMEDETOMIDINE HYDROCHLORIDE 1 000 µg')), [
        'DEXMEDETOMIDINE HYDROCHLORIDE 1000 UG in 1 VIAL',
      ])
      assertEquals(asRegistered(southAfrican('RECORMON 2 000 IU/0,3 ml', 'EACH PRE-FILLED SYRINGE CONTAINS \nEPOETIN BETA 16,7 ug')), [
        'EPOETIN BETA 16.7 UG in 1 PRE-FILLED SYRINGE',
      ])
      // A powder, reconstituted with 20 ml
      assertEquals(
        asRegistered(
          southAfrican(
            'IMIPENEM AND CILASTATIN ADCO 500 mg/20 ml',
            'EACH VIAL CONTAINS: IMIPENEM MONOHYDRATE EQUIVALENT TO ANHYDROUS IMIPENEM 500,0 mg CILASTATIN SODIUM EQUIVALENT TO CILASTATIN 500,0 mg',
          ),
        ),
        ['IMIPENEM MONOHYDRATE 500 MG + CILASTATIN SODIUM 500 MG in 1 VIAL'],
      )
    })

    it('in units other than of weight', () => {
      assertEquals(asRegistered(southAfrican('TRASYLOL', 'EACH 1 ml SOLUTION CONTAINS :APROTININ EQUIVALENT TO 10 000 KIU')), [
        'APROTININ 10000 KIU in 1 ML SOLUTION',
      ])
    })

    it('apart from the number of an isotope', () => {
      assertEquals(asRegistered(southAfrican('XOFIGO', 'EACH 1,0 ml SOLUTION CONTAINS \nRADIUM-224 0,53 ng')), ['RADIUM-224 0.53 NG in 1 ML SOLUTION'])
    })

    it('apart from the number in the name of a polymer', () => {
      assertEquals(asRegistered(southAfrican('FORLAX', 'EACH SACHET CONTAINS \nMACROGOL 4000 10,0 g')), ['MACROGOL 4000 10 G in 1 SACHET'])
      assertEquals(asRegistered(southAfrican('PROMIT 150 mg/ml', 'EACH 1 ml SOLUTION CONTAINS \nDEXTRAN 1 150 mg')), ['DEXTRAN 1 150 MG in 1 ML SOLUTION'])
      assertEquals(asRegistered(southAfrican('MACRODEX 6% IN NORMAL SALINE', 'EACH 100 ml CONTAINS \nDEXTRAN 70 60 g\nSODIUM CHLORIDE 0,9 g')), [
        'DEXTRAN 70 60 G + SODIUM CHLORIDE 0.9 G in 100 ML DOSE',
      ])
      assertEquals(asRegistered(southAfrican('TEARS NATURALE II', '1 ML\nDEXTRAN 70 1 MG\nHYDROXYPROPYL METHYLCELLULOSE 2910 3 MG')), [
        'DEXTRAN 70 1 MG + HYDROXYPROPYL METHYLCELLULOSE 2910 3 MG in 1 ML DOSE',
      ])
      assertEquals(asRegistered(southAfrican('EXPIGEN COUGH', 'EACH 10 ml SYRUP CONTAINS \nAMMONIUM CHLORIDE 34 mg\nPOLYSORBATE 20 36 mg')), [
        'AMMONIUM CHLORIDE 34 MG + POLYSORBATE 20 36 MG in 10 ML SYRUP',
      ])
    })

    it('in thousands, set apart by a space', () => {
      assertEquals(asRegistered(southAfrican('CITARA 1 000', 'EACH TABLET CONTAINS \nLEVETIRACETAM 1 000,0 mg')), ['LEVETIRACETAM 1000 MG in 1 TABLET'])
    })

    it('despite slips in how they are written', () => {
      assertEquals(asRegistered(southAfrican('TADALAFIL 5 MG TABLETS', 'Each tablet contains TADALAFIL 5,0 mg2')), ['TADALAFIL 5 MG in 1 TABLET'])
      assertEquals(
        asRegistered(southAfrican('LIPITOR 10', 'EACH TABLET CONTAINS \nATORVASTATIN CALCIUM EQUVALENT TO 10,0 mg ATORVASTATIN')),
        ['ATORVASTATIN CALCIUM 10 MG in 1 TABLET'],
      )
      assertEquals(
        asRegistered(
          southAfrican(
            'BETANOID CO',
            'EACH 1,0 ML CONTAINS: BETAMETHASONE SODIUM PHOSPHATE EQUIVALENT TO BETAMETHASONE (IN SOLUTION) 3,0 mg BETAMETHASONE ACETATE ( IN SUSPENSION) 3,0 mg',
          ),
        ),
        ['BETAMETHASONE SODIUM PHOSPHATE 3 MG + BETAMETHASONE ACETATE 3 MG in 1 ML DOSE'],
      )
      assertEquals(asRegistered(southAfrican('FRAXIPARINE 1 ml', 'EACH 1,0 ml SOLUTION CONTAINS \nNADROPARIN CALCIUM 9500,0 iu axa')), [
        'NADROPARIN CALCIUM 9500 IU in 1 ML SOLUTION',
      ])
    })
  })

  describe('reads packs of several kinds of dose', () => {
    const APREPITANT_CAPSULES = ['APREPITANT 125 MG in 1 125 MG CAPSULE', 'APREPITANT 80 MG in 1 80 MG CAPSULE']

    it('of one form in several strengths, the strongest first, however they are listed', () => {
      for (
        const ingredient of [
          'Each Capsule contains: Two capsules Aprepitant 80 mg; One capsule Aprepitant 125,mg',
          'EACH COMBI PACK CONTAINS: ONE CAPSULE OF APREPITANT 125,0 mg, TWO CAPSULES OF APREPITANT 80,0 mg',
          'EACH CAPSULE CONTAINS \nAPREPITANT 80,0 & 125,0 mg',
          'EACH BLISTER PACK CONTAINS TWO CAPSULES EACH CONTAINING APREPITANT 80,0 mg ONE CAPSULE CONTAINING APREPITANT 125,0 mg',
          'EACH BLISTER PACK CONTAINS: TWO CAPSULES, EACH CONTAINING: APREPITANT 80,0 mg ONE CAPSULE CONTAINING: APREPITANT 125,0 mg',
        ]
      ) {
        const medication = southAfrican('APREPITANT COMBI PACK', ingredient)
        assertEquals(asRegistered(medication), APREPITANT_CAPSULES, ingredient)
        assertEquals(medication.form, 'CAPSULE')
      }
    })

    it('told apart by color, in the order they are taken', () => {
      const rubaz_plus = southAfrican(
        'RUBAZ PLUS',
        'EACH PINK TABLET CONTAINS: DROSPIRENONE 3,0 mg ETHINYLESTRADIOL 0,02 mg LEVOMEFOLATE CALCIUM 0,451 mg EACH YELLOW TABLET CONTAINS: LEVOMEFOLATE CALCIUM 0,451 mg',
      )
      assertEquals(asRegistered(rubaz_plus), [
        'DROSPIRENONE 3 MG + ETHINYLESTRADIOL 0.02 MG + LEVOMEFOLATE CALCIUM 0.451 MG in 1 PINK TABLET',
        'LEVOMEFOLATE CALCIUM 0.451 MG in 1 YELLOW TABLET',
      ])
      assertEquals(rubaz_plus.form, 'TABLET')
    })

    it('with each amount before what it is of', () => {
      const triphasil = southAfrican(
        'TRIPHASIL',
        'EACH BROWN TABLET CONTAINS: 30, ug ETHINYL ESTRADIOL AND 50 ug LEVONORGESTREL, EACH WHITE TABLET CONTAINS: 40, ug ETHINYL ESTRADIOL AND 75 ug LEVONORGESTREL, EACH YELLOW TABLET CONTAINS: 30 ug ETHINYL ESTRADIOL AND 125 ug LEVONORGESTREL',
      )
      assertEquals(asRegistered(triphasil), [
        'ETHINYL ESTRADIOL 30 UG + LEVONORGESTREL 50 UG in 1 BROWN TABLET',
        'ETHINYL ESTRADIOL 40 UG + LEVONORGESTREL 75 UG in 1 WHITE TABLET',
        'ETHINYL ESTRADIOL 30 UG + LEVONORGESTREL 125 UG in 1 YELLOW TABLET',
      ])
      assertEquals(triphasil.form, 'TABLET')
    })

    it('recording the strengths of each, and no clinical drug', async () => {
      const [pack] = await performLookups(db, [
        southAfrican('APEMEZE COMBI PACK', 'EACH COMBI PACK CONTAINS: ONE CAPSULE OF APREPITANT 125,0 mg, TWO CAPSULES OF APREPITANT 80,0 mg'),
      ], { write_failure_files: false })
      assertEquals(pack.clinical_drug_id, null)
      assertEquals(pack.ingredients_of_doses.map((ingredients) => ingredients.map(({ strength }) => strength?.numerator_value)), [[125], [80]])
      assertEquals(withoutUnknownStrengths([pack]).with_strengths, [pack])
    })
  })

  describe('reads Zimbabwean strengths', () => {
    it('in percent, per 100 milliliters of a liquid and per 100 grams of anything else', () => {
      assertEquals(asRegistered(zimbabwean('ZENTEL', 'ALBENDAZOLE', '2.0%', 'SUSPENSION')), ['ALBENDAZOLE 2 G in 100 ML SUSPENSION'])
      assertEquals(asRegistered(zimbabwean('BETOPTIC', 'BETAXOLOL HYDROCHLORIDE', ' 0.5%', 'SOLUTION/DROPS; OPHTHALMIC')), [
        'BETAXOLOL HYDROCHLORIDE 0.5 G in 100 ML SOLUTION/DROPS',
      ])
      assertEquals(asRegistered(zimbabwean('DEXTROSE', 'DEXTROSE', '5%', 'INJECTABLE; IV (INFUSION)')), ['DEXTROSE 5 G in 100 ML INJECTABLE'])
      assertEquals(asRegistered(zimbabwean('CANESTEN', 'CLOTRIMAZOLE', '1%', 'CREAM; TOPICAL')), ['CLOTRIMAZOLE 1 G in 100 G CREAM'])
      assertEquals(asRegistered(zimbabwean('CANDID', 'CLOTRIMAZOLE', '1 %W/W', 'LOTION; TOPICAL')), ['CLOTRIMAZOLE 1 G in 100 G LOTION'])
      assertEquals(asRegistered(zimbabwean('HALOTHANE BP', 'HALOTHANE', '100%V/V', 'LIQUID')), ['HALOTHANE 100 ML in 100 ML LIQUID'])
      // Pure isoflurane, 100 ml of which weighs 150 g
      assertEquals(asRegistered(zimbabwean('FORANE', 'ISOFLURANE', '100%', 'LIQUID; ORAL')), ['ISOFLURANE 100 G in 100 G LIQUID'])
      // An infusion is made up by volume, whatever the register says of its weight
      assertEquals(asRegistered(zimbabwean('SODIUM CHLORIDE', 'SODIUM CHLORIDE', '0.9% W/W', 'INJECTABLE; IV (INFUSION)')), [
        'SODIUM CHLORIDE 0.9 G in 100 ML INJECTABLE',
      ])
    })

    it('in percent, however it is spelled', () => {
      assertEquals(asRegistered(zimbabwean('ACYCLOVIR', 'ACYCLOVIR', '5% M/M', 'CREAM; TOPICAL')), ['ACYCLOVIR 5 G in 100 G CREAM'])
      assertEquals(asRegistered(zimbabwean('DERIVA AQUEOUS GEL', 'ADAPALENE', '0.1% WW', 'GEL')), ['ADAPALENE 0.1 G in 100 G GEL'])
      assertEquals(asRegistered(zimbabwean('GERMSTOP', 'POVIDONE IODINE', '1%M/V', 'SOLUTION/MOUTHWASH; ORAL')), [
        'POVIDONE IODINE 1 G in 100 ML SOLUTION/MOUTHWASH',
      ])
      assertEquals(asRegistered(zimbabwean('SODIUM CHLORIDE', 'SODIUM CHLORIDE', '0.9 % (W/V)', 'INJECTABLE; IV (INFUSION)')), [
        'SODIUM CHLORIDE 0.9 G in 100 ML INJECTABLE',
      ])
      assertEquals(asRegistered(zimbabwean('PROVIVE', 'PROPOFOL', '1% W/V/20ML', 'INJECTABLE; IV (INFUSION)')), ['PROPOFOL 1 G in 100 ML INJECTABLE'])
      assertEquals(asRegistered(zimbabwean('DERMAPAL - CALAMINE CREAM', 'CALAMINE; ZINC OXIDE', '4/3 % W/W', 'CREAM; TOPICAL')), [
        'CALAMINE 4 G + ZINC OXIDE 3 G in 100 G CREAM',
      ])
    })

    it('but not a percentage that could be of several things, or be none', () => {
      assertEquals(asRegistered(zimbabwean('GRAYS MILK OF MAGNESIA', 'MAGNESIUM HYDROXIDE', '8.1% W/W /5ML', 'SUSPENSION')), [
        'MAGNESIUM HYDROXIDE ? in 1 DOSE SUSPENSION',
      ])
      assertEquals(asRegistered(zimbabwean('POWERCORT SPRAY', 'CLOBETASOL PROPIONATE', '0.05%W/WMG', 'SOLUTION')), [
        'CLOBETASOL PROPIONATE ? in 1 DOSE SOLUTION',
      ])
      assertEquals(asRegistered(zimbabwean('ELOVERA CREAM', 'ALOE EXTRACT; VITAMIN E ACETATE', '105; 0.5% W/W', 'CREAM; TOPICAL')), [
        'ALOE EXTRACT ? + VITAMIN E ACETATE 0.5 G in 100 G CREAM',
      ])
    })

    it('of several ingredients, per what the last of them says', () => {
      assertEquals(asRegistered(zimbabwean('BENCOLE', 'SULPHAMETHOXAZOLE; TRIMETHOPRIM', '200; 40 MG/5ML', 'SUSPENSION; ORAL')), [
        'SULPHAMETHOXAZOLE 200 MG + TRIMETHOPRIM 40 MG in 5 ML SUSPENSION',
      ])
      assertEquals(
        asRegistered(zimbabwean('NEODEXONE', 'DEXAMETHASONE SODIUM PHOSPHATE; NEOMYCIN SULPHATE', '0.1; 0.5% W/W', 'CREAM; TOPICAL')),
        ['DEXAMETHASONE SODIUM PHOSPHATE 0.1 G + NEOMYCIN SULPHATE 0.5 G in 100 G CREAM'],
      )
      assertEquals(asRegistered(zimbabwean('LOPINAVIR; RITONAVIR', 'LOPINAVIR; RITONAVIR', '200/50 MG', 'TABLET; ORAL')), [
        'LOPINAVIR 200 MG + RITONAVIR 50 MG in 1 TABLET TABLET',
      ])
    })

    it('in thousands and millions', () => {
      assertEquals(asRegistered(zimbabwean('NYSTATIN N DOME', 'NYSTATIN', '100 000IU/ML', 'SUSPENSION')), ['NYSTATIN 100000 IU in 1 ML SUSPENSION'])
      assertEquals(asRegistered(zimbabwean('ROVAMYCINE', 'SPIRAMYCIN', '3X10^6 IU', 'TABLET, COATED; ORAL')), ['SPIRAMYCIN 3 MIU in 1 TABLET TABLET, COATED'])
      assertEquals(asRegistered(zimbabwean('ULTRACILLIN LA', 'BENZATHINE PENICILLIN', '2.4X10^6 U', 'POWDER/INJECTABLE; INJECTION')), [
        'BENZATHINE PENICILLIN 2.4 MU in 1 INJECTION POWDER/INJECTABLE',
      ])
      assertEquals(asRegistered(zimbabwean('BENZYLPENICILLIN', 'BENZYLPENICILLIN', '5M IU', 'POWDER/INJECTABLE; INJECTION')), [
        'BENZYLPENICILLIN 5 MIU in 1 INJECTION POWDER/INJECTABLE',
      ])
      assertEquals(asRegistered(zimbabwean('INSUMAN COMB 30', 'INSULIN HR 1799', '100 I.U/ML', 'SUSPENSION')), ['INSULIN HR 1799 100 IU in 1 ML SUSPENSION'])
      assertEquals(asRegistered(zimbabwean('KEMOPLAT', 'CISPLATIN', '0,5MG/ML', 'INJECTABLE; INJECTION')), ['CISPLATIN 0.5 MG in 1 ML INJECTABLE'])
    })
  })

  describe('takes the form', () => {
    const formOf = (productName: string, ingredient: string) => {
      const { form, routes } = southAfrican(productName, ingredient)
      return { form, routes }
    }

    it('the register states over one the trade name suggests', () => {
      assertEquals(formOf('RUBRAGEL MINTS', 'EACH TABLET CONTAINS MAGNESIUM OXIDE 220 mg').form, 'TABLET')
      assertEquals(formOf('CORALAN 5 mg', 'EACH TABLET CONTAINS IVABRADINE 5,0 mg').form, 'TABLET')
      assertEquals(formOf('ORAL REHYDRATION SALTS', 'EACH SACHET CONTAINS SODIUM CHLORIDE 1,3 g').form, 'SACHET')
      assertEquals(formOf('GASTROGEL', 'EACH 10,0 ml SUSPENSION CONTAINS MAGNESIUM CARBONATE 500,0 mg').form, 'SUSPENSION')
      assertEquals(formOf('RESMED ALUMINIUM HYDROXIDE GEL BP', 'EACH 5 g SUSPENSION CONTAINS ALUMINIUM HYDROXIDE GEL 2 g').form, 'SUSPENSION')
      assertEquals(formOf('ASACOL ENEMA', 'EACH 50,0 ml SUSPENSION CONTAINS MESALAZINE 2,0 g'), { form: 'SUSPENSION', routes: ['RECTAL'] })
    })

    it('with the route the trade name gives', () => {
      assertEquals(formOf('TRAVOGEN VAGINAL', 'EACH 1 g CREAM CONTAINS ISOCONAZOLE NITRATE 10,0 mg'), { form: 'CREAM', routes: ['VAGINAL'] })
      assertEquals(formOf('BANDERM NASAL', '100 G\nMUPIROCIN CALCIUM 2,15 G'), { form: 'OINTMENT', routes: ['NASAL'] })
    })

    it('the trade name suggests where the register states none as telling', () => {
      assertEquals(formOf('ONBREZ BREEZHALER', 'EACH CAPSULE CONTAINS INDACATEROL 150,0 ug').form, 'INHALATION')
      assertEquals(formOf('PEVARYL SPRAY', 'EACH 100 g SOLUTION CONTAINS ECONAZOLE NITRATE 1,0 g').form, 'SPRAY')
      assertEquals(formOf('ANDROGEL', 'EACH 5,0 g SACHET CONTAINS TESTOSTERONE 50,0 mg').form, 'GEL')
      assertEquals(formOf('VOLTAREN EMULGEL', 'EACH 100 g CONTAINS DICLOFENAC SODIUM 1,0 g').form, 'GEL')
    })
  })

  describe('looks an ingredient up', () => {
    async function namesFound(names: string[]) {
      const ids = await lookupDrugIngredientSnomedConceptIds(db, names.map((name) => ({ name, forms: [] })))
      const concepts = await db.selectFrom('snomed_inferred_canonical_name_and_category')
        .where('id', 'in', [...ids.values()])
        .select(['id', 'name'])
        .execute()
      return names.map((name) => concepts.find(({ id }) => String(id) === ids.get(name))?.name)
    }

    it('as what it is a salt or hydrate of, over another substance with a like name', async () => {
      assertEquals(
        await namesFound([
          'CALCIUM FOLINATE PENTAHYDRATE',
          'ANHYDROUS SODIUM SULPHATE',
          'TULOBUTEROL HYDROCHLORIDE',
          'LEVOBUPIVACAINE HYDROCHLORIDE MONOHYDRATE',
          'LUTROPIN ALFA  (R-HLH)',
        ]),
        ['Calcium folinate', 'Sodium sulfate', 'Tulobuterol', 'Levobupivacaine hydrochloride', 'Lutropin alfa'],
      )
    })

    it('as the salt it says it is of, and not without its isotope', async () => {
      assertEquals(
        await namesFound(['ROSUVASTATIN (AS ROSUVASTATIN CALCIUM)', 'CASPOFUNGIN (AS ACETATE)', 'SODIUM IODIDE (131 I)']),
        ['Rosuvastatin calcium', 'Caspofungin acetate', 'Sodium iodide (131-I)'],
      )
    })

    it('misspelled', async () => {
      assertEquals(await namesFound(['ASPRIN', 'EMPAGLIFLOZEN', 'ASORBIC ACID']), ['Aspirin', 'Empagliflozin', 'Ascorbic acid'])
    })

    it('not at all when SNOMED is known not to have it, or its name says nothing of what it is', () => {
      assertEquals(['DAPIVIRINE', 'CAMPHORATED OPIUM TINCTURE', 'HYDROCHLORIDE', 'ANHYDROUS', '800 MG'].flatMap(namesOfIngredient), [])
    })

    it('by terms SNOMED has', async () => {
      const terms = uniq(Object.values(KNOWN_AS))
      const described = await db.selectFrom('snomed_description')
        .innerJoin('snomed_inferred_canonical_name_and_category', 'snomed_inferred_canonical_name_and_category.id', 'snomed_description.concept_id')
        .where('category', '=', 'substance')
        .where('term', 'in', terms)
        .select('term')
        .distinct()
        .execute()
      assertEquals(terms.filter((term) => !described.some((description) => description.term === term)), [])
    })
  })

  describe('reads as one ingredient', () => {
    const ingredientsOf = (ingredient: string) => asRegistered(southAfrican('ANY', ingredient))

    it('one said twice over', () => {
      assertEquals(ingredientsOf('EACH TABLET CONTAINS \nARIPIPRAZOLE 5,0 mg\nARIPIPRAZOLE 5,0 mg'), ['ARIPIPRAZOLE 5 MG in 1 TABLET'])
    })

    it('one with what kind it is after a comma', () => {
      assertEquals(ingredientsOf('EACH 1 000 ml CONTAINS \nDEXTROSE, ANHYDROUS 50,0 g\nSODIUM CHLORIDE 9,0 g'), [
        'DEXTROSE ANHYDROUS 50 G + SODIUM CHLORIDE 9 G in 1000 ML DOSE',
      ])
    })

    it('one in units, a numbered vitamin, and one in micrograms whose micro sign is corrupted', () => {
      assertEquals(ingredientsOf('EACH VIAL CONTAINS \nBOTULINUM NEUROTOXIN TYPE 50,0 UNITS'), ['BOTULINUM NEUROTOXIN TYPE 50 UNITS in 1 VIAL'])
      assertEquals(ingredientsOf('EACH TABLET CONTAINS \nVITAMIN B12 3,6 ug\nVITAMIN B6 1,2 mg'), ['VITAMIN B12 3.6 UG + VITAMIN B6 1.2 MG in 1 TABLET'])
      assertEquals(ingredientsOf('Each 1,0 ml of solution contains TRAVOPROST 40,0 ╡g TIMOLOL MALEATE EQUIVALENT TO TIMOLOL 5,0 mg'), [
        'TRAVOPROST 40 UG + TIMOLOL MALEATE 5 MG in 1 ML SOLUTION',
      ])
    })
  })

  describe('records strengths as SNOMED states them', () => {
    it('per what the dose is one of', async () => {
      await assertStrengths([
        [southAfrican('PULMICORT TURBUHALER 200 ug/dose', 'EACH METERED DOSE CONTAINS \nBUDESONIDE 200,0 ug'), ['200 microgram per 1 Actuation']],
        [southAfrican('RELENZA', 'EACH BLISTER CONTAINS \nZANAMIVIR 5,0 mg'), ['5 milligram per 1 Blister']],
        [southAfrican('FASLODEX', 'EACH PRE-FILLED SYRINGE CONTAINS \nFULVESTRANT 250,0 mg'), ['250 milligram per 1 Syringe']],
        [southAfrican('MIRENA', 'EACH INTRAUTERINE SYSTEM CONTAINS \nLEVONORGESTREL 52,0 mg'), ['52 milligram per 1 System']],
        [southAfrican('VERSATIS 5 %', 'EACH PLASTER CONTAINS \nLIDOCAINE 700,0 mg'), ['700 milligram per 1 Plaster']],
        [zimbabwean('BECLATE 200', 'BECLOMETHASONE DIPROPIONATE', '200MCG', 'INHALATION'), ['200 microgram per 1 Actuation']],
        [zimbabwean('BUNASE 200', 'BUDESONIDE', '200MCG', 'SPRAY, METERED; NASAL'), ['200 microgram per 1 Actuation']],
        // An amount of what is not said
        [zimbabwean('IBUPROFEN', 'IBUPROFEN', '100MG', 'SUSPENSION; ORAL'), [null]],
        [zimbabwean('FRUDIS', 'FUROSEMIDE', '10MG', 'INJECTABLE; INJECTION'), [null]],
      ])
    })

    it('of a polymer of the size registered, with the product of any size where that size has none', async () => {
      const [forlax, promit] = await recorded([
        southAfrican('FORLAX', 'EACH SACHET CONTAINS \nMACROGOL 4000 10,0 g'),
        southAfrican('PROMIT 150 mg/ml', 'EACH 1 ml SOLUTION CONTAINS \nDEXTRAN 1 150 mg'),
      ])
      assertEquals(forlax.medicinal_product, 'Product containing only macrogol 4000')
      assertEquals(forlax.strengths, ['10 gram per 1 Sachet'])
      assertEquals(promit.medicinal_product, 'Product containing only dextran')
      assertEquals(promit.strengths_of, ['Dextran 1'])
      assertEquals(promit.strengths, ['150 milligram per 1 Milliliter'])
    })

    it('of the salt when it is the salt that is weighed', async () => {
      await assertStrengthsOf([
        [southAfrican('SUBLIMAZE 2 ml', '1 ML\nFENTANYL CITRATE 0,0785 MG'), ['Fentanyl citrate']],
        [zimbabwean('CEFTRIAXONE', 'CEFTRIAXONE SODIUM', '100MG/VIAL', 'INJECTABLE; INJECTION'), ['Ceftriaxone sodium']],
        // Both weights, of which the salt's is the one read
        [
          southAfrican(
            'PRAMIPEXOLE 0,125 MG GLENMARK',
            'Each tablet contains \n0,125 mg PRAMIPEXOLE DIHYDROCHLORIDE EQUIVALENT TO PRAMIPEXOLE 0,088 mg',
          ),
          ['Pramipexole dihydrochloride'],
        ],
      ])
    })

    it('of what it is a salt of when registered as equivalent to that', async () => {
      await assertStrengthsOf([
        [southAfrican('SUBLIMAZE 10 ml', 'EACH 1 ml CONTAINS \nFENTANYL CITRATE 0,0785 Mg EQUIVALENT TO 0,05MG FENTANYL BASE'), ['Fentanyl']],
        // Neither strength is one SNOMED has
        [
          southAfrican(
            'VALDUO 7/111',
            'EACH TABLET CONTAINS AMLODIPINE BESYLATE EQUIVALENT TO AMLODIPINE 7,0 mg VALSARTAN 111,0 mg',
          ),
          ['Amlodipine', 'Valsartan'],
        ],
        [southAfrican('PAROXETINE 33', 'EACH TABLET CONTAINS \nPAROXETINE HYDROCHLORIDE EQUIVALENT TO 33,0 mg'), ['Paroxetine']],
      ])
    })

    it('of what it is a salt of when SNOMED has the strength of that alone', async () => {
      await assertStrengthsOf([
        [zimbabwean('ASTHALIN', 'SALBUTAMOL SULPHATE', '100MCG', 'INHALATION'), ['Salbutamol']],
        // It has both of 15 mg of dextromethorphan in 5 ml and of its hydrobromide
        [southAfrican('BENYLIN DRY COUGH', 'EACH 5 ml SYRUP CONTAINS \nDEXTROMETHORPHAN HYDROBROMIDE 15 mg'), ['Dextromethorphan hydrobromide']],
      ])
    })

    it('only in the units it has', async () => {
      await assertStrengths([
        [southAfrican('TRASYLOL', 'EACH 1 ml SOLUTION CONTAINS :APROTININ EQUIVALENT TO 10 000 KIU'), ['10000 Kallikrein inactivator unit per 1 Milliliter']],
        [southAfrican('GLUSCAN', 'EACH 1,0 ml CONTAINS FLUDEOXYGLUCOSE (18 F) 600,0 MBq'), ['600 Megabecquerel per 1 Milliliter']],
        [southAfrican('FILGRASTIM TEVA 30', 'EACH PRE-FILLED SYRINGE CONTAINS :\nFILGRASTIM 30 MIU'), ['30 Megainternational unit per 1 Syringe']],
        [zimbabwean('ACTRAPID HM (GE)', 'BIO-SYNTHETIC HUMAN SOLUBLE INSULIN', '100 UNITS/ML', 'INJECTABLE; INJECTION'), ['100 Unit per 1 Milliliter']],
        [southAfrican('AVAXIM 80', 'EACH 0,5 ml SUSPENSION CONTAINS \nHEPATITISVIRUS 80,0 antigen units'), [null]],
      ])
    })

    it('with the clinical drug that is of the dose, and not of the form a trade name suggests', async () => {
      const [angeliq, advil, fungistop] = await recorded([
        southAfrican('ANGELIQ', 'EACH TABLET CONTAINS \nDROSPIRENONE 2,0 mg\nOESTRADIOL HEMIHYDRATE EQUIVALENT TO OESTRADIOL 1,0 mg'),
        southAfrican('ADVIL LIQUI-GELS 200', 'EACH CAPSULE CONTAINS \nIBUPROFEN 200,0 mg'),
        southAfrican('*FUNGISTOP VAGINAL', 'EACH 100 g CREAM CONTAINS :CLOTRIMAZOLE 1,0 g'),
      ])
      // SNOMED has the cutaneous cream alone in this strength
      assertEquals(fungistop.clinical_drug, null)
      assertEquals(fungistop.strengths, ['0.01 gram per 1 gram'])
      assertEquals(angeliq.strengths, ['2 milligram per 1 Tablet', '1 milligram per 1 Tablet'])
      assertEquals(advil.clinical_drug, 'Product containing precisely ibuprofen 200 milligram/1 each conventional release oral capsule')
    })

    it('of no other salt than the one labelled', async () => {
      await assertStrengthsOf([
        // SNOMED has 50 mg of metoprolol tartrate
        [zimbabwean('METOPROLOL', 'METOPROLOL SUCCINATE', '50MG', 'TABLET; ORAL'), ['Metoprolol succinate']],
        // and filgrastim and iodine in these strengths, which these are not mere salts of
        [southAfrican('PELGRAZ', 'EACH 0,6 ml SYRINGE CONTAINS \nPEGFILGRASTIM 6,0 mg'), ['Pegfilgrastim']],
        [southAfrican('BETADINE', 'EACH 100 ml SOLUTION CONTAINS \nPOVIDONE-IODINE 10,0 g'), ['Povidone iodine']],
      ])
    })

    it('of what it is registered as equivalent to, be it a salt of that or not', async () => {
      await assertStrengthsOf([
        [southAfrican('BLOK-IOD', 'EACH TABLET CONTAINS \nPOTASSIUM IODATE 84,5 mg EQUIVALENT TO 50 mg IODINE'), ['Iodine']],
        [
          southAfrican('ILOSONE', 'EACH 5 ml SUSPENSION CONTAINS \nERYTHROMYCIN ESTOLATE EQUIVALENT TO ERYTHROMYCIN 125 mg'),
          ['Erythromycin'],
        ],
        [
          southAfrican('LEUCOVORIN', 'EACH 10,0 ml SOLUTION CONTAINS \nCALCIUM FOLINATE PENTAHYDRATE EQUIVALENT TO LEUCOVORIN ANHYDROUS 100,0 mg'),
          ['Folinic acid'],
        ],
        [southAfrican('MEROPENEM', 'EACH VIAL CONTAINS \nMEROPENEM TRIHYDRATE EQUIVALENT TO MEROPENEM ANHYDROUS 500,0 mg'), ['Meropenem']],
        [
          southAfrican('PEDIAZOLE', 'EACH 5 ml SUPENSION CONTAINS \nERYTHROMYCIN ETHYL SUCCINATE EQUIVALENT TO 200 mg ERYTHROMYCINSULFAFURAZOLE 600 mg'),
          ['Erythromycin', 'Sulfafurazole'],
        ],
      ])
    })

    it('of the drug in a solution of so many percent', async () => {
      await assertStrengths([
        [
          southAfrican(
            'SAVLON',
            'EACH 100 ml LIQUID CONTAINS \nCETRIMIDE SOLUTION 40 % 37,5 ml\nCHLORHEXIDINE GLUCONATE SOLUTION 20 % 5,7 ml',
          ),
          ['0.15 gram per 1 Milliliter', '0.0114 gram per 1 Milliliter'],
        ],
      ])
    })

    it('with no clinical drug of another form than the one registered', async () => {
      const [ondansetron, doxorubicin, doxorubicin_powder, clotrimazole] = await recorded([
        // SNOMED has 4 mg of it to put on the tongue
        southAfrican('EMISTOP 4 mg', 'EACH AMPOULE CONTAINS \nONDANSETRON HYDROCHLORIDE EQUIVALENT TO ONDANSETRON 4,0 mg'),
        // and 10 mg of this as a powder
        zimbabwean('DOXORUBICIN', 'DOXORUBICIN HYDROCHLORIDE', '10MG', 'SOLUTION; INJECTION'),
        zimbabwean('DOXORUBICIN', 'DOXORUBICIN HYDROCHLORIDE', '10MG', 'POWDER/INJECTABLE; INJECTION'),
        // and 100 mg of this as a vaginal tablet
        zimbabwean('CANDID', 'CLOTRIMAZOLE', '100MG', 'PESSARY; VAGINAL'),
      ])
      assertEquals(ondansetron.clinical_drug, null)
      assertEquals(ondansetron.strengths, ['4 milligram per 1 Ampule'])
      assertEquals(doxorubicin.clinical_drug, null)
      assertEquals(
        doxorubicin_powder.clinical_drug,
        'Product containing precisely doxorubicin hydrochloride 10 milligram/1 vial powder for conventional release solution for injection',
      )
      assertEquals(clotrimazole.clinical_drug, null)
    })

    it('with the clinical drug of a solution, or else of a powder, when the volume of a vial is known', async () => {
      const [amikacin, epirubicin, cefuroxime, doxorubicin] = await recorded([
        southAfrican('AMIKACIN 500 1 g/4 ml EMCURE', 'EACH VIAL CONTAINS AMIKACIN SULPHATE EQUIVALENT TO AMIKACIN 1,0 g'),
        southAfrican('EPIRUBICIN 50 mg/25 ml FRESENIUS', 'EACH VIAL CONTAINS \nEPIRUBICIN HYDROCHLORIDE 50,0 mg'),
        southAfrican('ALKOXIME 750 mg', 'EACH 15,0 ml VIAL CONTAINS \nCEFUROXIME SODIUM EQUIVALENT TO CEFUROXIME 750,0 mg'),
        southAfrican(
          'RUBEXET LIPOSOMAL 20 mg/10 ml',
          'EACH VIAL CONTAINS: DOXORUBICIN HYDROCHLORIDE IN A PEGYLATED LIPOSOMAL FORMULATION 20,0 mg',
        ),
      ])
      // SNOMED has no clinical drug of it in liposomes
      assertEquals(doxorubicin.clinical_drug, null)
      assertEquals(doxorubicin.strengths, ['2 milligram per 1 Milliliter'])
      assertEquals(amikacin.strengths, ['250 milligram per 1 Milliliter'])
      assertEquals(
        amikacin.clinical_drug,
        'Product containing precisely amikacin (as amikacin sulfate) 250 milligram/1 milliliter conventional release solution for infusion and/or injection',
      )
      assertEquals(
        epirubicin.clinical_drug,
        'Product containing precisely epirubicin hydrochloride 2 milligram/1 milliliter conventional release solution for infusion and/or injection',
      )
      // Of 50 mg in a milliliter there are only eye drops
      assertEquals(cefuroxime.strengths, ['750 milligram per 1 Vial'])
    })

    it('of the medicinal product of two salts of one substance, and of nothing else', async () => {
      const [betanoid] = await recorded([
        southAfrican(
          'BETANOID CO',
          'EACH 1,0 ML CONTAINS: BETAMETHASONE SODIUM PHOSPHATE EQUIVALENT TO BETAMETHASONE (IN SOLUTION) 3,0 mg BETAMETHASONE ACETATE ( IN SUSPENSION) 3,0 mg',
        ),
      ])
      assertEquals(betanoid.medicinal_product, 'Product containing only betamethasone')
      assertEquals(betanoid.strengths, ['3 milligram per 1 Milliliter', '3 milligram per 1 Milliliter'])
    })
  })
})
