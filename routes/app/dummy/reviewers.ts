import { reviewers } from '../../../db/models/dummy/reviewers.ts'
import { jsonSearchHandler } from '../../../util/jsonSearchHandler.ts'

export const handler = jsonSearchHandler(reviewers)
