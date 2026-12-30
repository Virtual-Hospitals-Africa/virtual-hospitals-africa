import type { ConsultationOrder, Orderable, OrderType } from '../../../shared/consultation/orders.ts'
import type { TrxOrDb } from '../../../types.ts'
import { exists } from '../../../util/exists.ts'
import { searchDummy } from './_search.ts'

const ORDERABLES: Orderable[] = [
  {
    id: 'c0000000-0000-4000-8000-000000000001',
    type: 'laboratory',
    name: 'Sputum GeneXpert MTB/RIF',
    description: 'Sputum',
    specimens: ['Sputum'],
    body_site: null,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000002',
    type: 'laboratory',
    name: 'GeneXpert MTB/RIF Ultra',
    description: 'Sputum or cerebrospinal fluid',
    specimens: ['Sputum', 'Cerebrospinal fluid'],
    body_site: null,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000003',
    type: 'laboratory',
    name: 'GeneXpert HIV-1 viral load',
    description: 'Blood',
    specimens: ['Blood'],
    body_site: null,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000004',
    type: 'diagnostic_test',
    name: 'Chest X-ray',
    description: 'Imaging',
    specimens: [],
    body_site: 'Chest',
  },
  {
    id: 'c0000000-0000-4000-8000-000000000005',
    type: 'diagnostic_test',
    name: 'Chest CT',
    description: 'Imaging',
    specimens: [],
    body_site: 'Chest',
  },
  {
    id: 'c0000000-0000-4000-8000-000000000006',
    type: 'diagnostic_test',
    name: 'Chest ultrasound',
    description: 'Imaging',
    specimens: [],
    body_site: 'Chest',
  },
  {
    id: 'c0000000-0000-4000-8000-000000000007',
    type: 'regime',
    name: 'Paracetamol 1 g',
    description: 'Oral',
    specimens: [],
    body_site: null,
  },
  {
    id: 'c0000000-0000-4000-8000-000000000008',
    type: 'regime',
    name: 'Paracetamol 500 mg',
    description: 'Oral',
    specimens: [],
    body_site: null,
  },
]

function orderable(name: string) {
  return exists(ORDERABLES.find((orderable) => orderable.name === name))
}

function all(): ConsultationOrder[] {
  const ordered = { by: 'Sister Jane Smith', organization_name: 'Hillbrow Community Clinic', at: new Date().toISOString() }
  return [
    {
      id: 'd0000000-0000-4000-8000-000000000001',
      orderable: orderable('Paracetamol 1 g'),
      note: 'As needed for fever, no more than 4 times a day',
      specimen: null,
      priority: null,
      body_site: null,
      duration_days: 3,
      ordered,
    },
    {
      id: 'd0000000-0000-4000-8000-000000000002',
      orderable: orderable('Chest X-ray'),
      note: 'Crackles in the right upper zone. Tuberculosis or lower respiratory tract infection?',
      specimen: null,
      priority: 'Non-urgent',
      body_site: 'Chest',
      duration_days: null,
      ordered,
    },
    {
      id: 'd0000000-0000-4000-8000-000000000003',
      orderable: orderable('Sputum GeneXpert MTB/RIF'),
      note: 'Cough for 3 weeks with night sweats and weight loss',
      specimen: 'Sputum',
      priority: 'Non-urgent',
      body_site: null,
      duration_days: null,
      ordered,
    },
  ]
}

// Stands in for orders until there is a model of them. Every patient has the same ones and none can be added.
export const orders = {
  findAll(_trx: TrxOrDb, _search: { patient_encounter_id: string }): Promise<ConsultationOrder[]> {
    return Promise.resolve(all())
  },
  getById(_trx: TrxOrDb, { id }: { patient_encounter_id: string; id: string }): Promise<ConsultationOrder | null> {
    return Promise.resolve(all().find((order) => order.id === id) ?? null)
  },
  getOrderable(_trx: TrxOrDb, { id }: { id: string }): Promise<Orderable | null> {
    return Promise.resolve(ORDERABLES.find((orderable) => orderable.id === id) ?? null)
  },
  search(_trx: TrxOrDb, search_terms: { search?: string; type?: OrderType }) {
    return searchDummy(ORDERABLES.filter(({ type }) => !search_terms.type || type === search_terms.type), search_terms)
  },
}
