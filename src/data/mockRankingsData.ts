import { mockCommunities } from './mockCommunities'
import { mockFacilities } from './mockFacilities'
import { rankCommunities } from '../utils/scoring'

/** Baseline priority ranking under the balanced default weights. */
export const mockRankings = rankCommunities(mockCommunities, mockFacilities)
