import { followupUncertaintyFailures, validateFollowupUncertainty } from './chat-followup-uncertainty-checks.mjs'

export const validateMixedUpdates = challenge => validateFollowupUncertainty(challenge, { turns: 87, maxFamilyTurns: 6 })

export function mixedUpdateFailures(result, row, index, family) {
  return followupUncertaintyFailures(result, row, index, family)
}
