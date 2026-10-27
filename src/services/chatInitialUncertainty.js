import { initialDuration } from './chatInitialDuration.js'
import { initialScore } from './chatInitialScore.js'

export function initialUncertainty(message, stage, durationDetector) {
  const onset = initialDuration(message, stage, durationDetector, { allowScoreDetails: true })
  if (!onset || onset.answer.unclear !== true) return null
  const score = initialScore(onset.facts, stage, { allowInline: true })
  if (!score || score.score !== null) return null
  return { facts: score.facts, durationAnswer: onset.answer }
}
