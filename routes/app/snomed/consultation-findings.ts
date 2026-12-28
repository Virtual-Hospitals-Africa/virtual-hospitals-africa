import { snomed_warning_signs } from '../../../db/models/snomed_warning_signs.ts'
import { searchConsultationMeasurements } from '../../../shared/consultation/measurements.ts'
import { TrxOrDb } from '../../../types.ts'
import { jsonSearchHandler } from '../../../util/jsonSearchHandler.ts'

type SearchTerms = Parameters<typeof snomed_warning_signs.search>[1]

// Findings as the warning signs page searches them, led by the measurements that can be taken
export const handler = jsonSearchHandler({
  async search(trx: TrxOrDb, search_terms: SearchTerms, opts: { page: number }) {
    const findings = await snomed_warning_signs.search(trx, search_terms, opts)
    const measurements = opts.page === 1 ? searchConsultationMeasurements(search_terms.search ?? '') : []
    return { ...findings, results: [...measurements, ...findings.results] }
  },
})
