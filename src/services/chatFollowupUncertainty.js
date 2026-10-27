import policy from '../../backend/data/chat_followup_uncertainty.json' with { type: 'json' }
import textRules from '../../backend/data/chat_rules.json' with { type: 'json' }
import durationRules from '../../backend/data/chat_duration_reply.json' with { type: 'json' }
import scoreRules from '../../backend/data/chat_score_statement.json' with { type: 'json' }
import { hasSeparateDetails, retractSymptoms } from './chatText.js'
import { durationReply } from './chatDurationReply.js'
import { scoreStatement } from './chatScoreStatement.js'
import { scoreAmbiguity } from './chatScoreAmbiguity.js'
import { initialScore } from './chatInitialScore.js'
import { initialDuration } from './chatInitialDuration.js'
import { initialUncertainty } from './chatInitialUncertainty.js'
import { shortPainScore } from './chatShortScore.js'

const scoreHistory = new RegExp(`\\b(?:(?:${scoreRules.report}|pain score(?: is| ay)?|score(?: is| ay)?)\\s+)?${textRules.assessment_details.severity_value}\\b`, 'gi')
const onsetHistory = new RegExp(`\\b(?:${durationRules.atom})\\b`, 'gi')
const wholeOnset = new RegExp(`^(?:${durationRules.atom})${durationRules.polite}[.!]*$`, 'i')
const trailingOnset = new RegExp(`[ \\t]+(${durationRules.atom})${durationRules.polite}[.!]*$`, 'i')
const scoreReport = new RegExp(`^(?:${scoreRules.report})[ \\t]+`, 'i')

function retainedHistory(history, fields, source) {
  const remove = new Set([...fields, ...['severity', 'duration'].filter(field => !source[field] || source[`${field}_uncertain`] === true)])
  if (remove.has('severity')) history = history.replace(scoreHistory, ' ')
  if (remove.has('duration')) history = history.replace(onsetHistory, ' ')
  return history.replace(/\s*([;,.])(?:\s*[;,.])*\s*/g, '$1 ').replace(/\s+/g, ' ').replace(/^[\s,;.]+|[\s,;.]+$/g, '')
}

function clearScore(text) {
  const statement = scoreStatement(text, 'ASK_SEVERITY')
  if (statement) return statement.score
  const answer = text.replace(scoreReport, '')
  const scaled = answer.match(/^(10|[0-9])[ \t]*(?:\/|out of)[ \t]*10[.!]*$/i)
  return scaled ? Number(scaled[1]) : shortPainScore(answer, 'ASK_SEVERITY')
}

function sequentialHistory(history) {
  const clauses = history.split(/\.[ \t]+/)
  if (clauses.length < 2 || clauses.length > policy.max_history_clauses || hasSeparateDetails(clauses[0])) return history
  const latest = {}
  for (const clause of clauses.slice(1)) {
    const score = clearScore(clause)
    if (score !== null) latest.severity = `${score}/10`
    else if (wholeOnset.test(clause)) latest.duration = clause
    else return history
  }
  // Collapse only standalone confirmed answer turns, never arbitrary complaint clauses.
  const first = retainedHistory(clauses[0], Object.keys(latest), { severity: true, duration: true })
  return [first, latest.severity, latest.duration].filter(Boolean).join('. ')
}

function unknownScore(text, durationDetector) {
  const statement = scoreStatement(text, 'ASK_SEVERITY')
  if (statement) return statement.score === null ? { facts: '' } : null
  if (scoreAmbiguity(text, 'ASK_SEVERITY')) return { facts: '' }
  const candidate = initialScore(text, 'ASK_SYMPTOMS', { allowInline: true })
  return candidate && candidate.score === null && !candidate.facts.match(scoreHistory)
    && !durationDetector(candidate.facts) ? candidate : null
}

export function followupUncertainty(message, source, durationDetector) {
  if (!source || typeof source !== 'object' || !['GUIDANCE', 'ASK_SEVERITY', 'ASK_DURATION'].includes(source.stage)
      || source.focus_required || source.reference_required || source.safety_screen || ['urgent', 'uncertain'].includes(source.safety_outcome)
      || typeof message !== 'string' || message.length > policy.max_message_characters) return null
  let history = source.original_message || source.originalMessage
  if (typeof history !== 'string' || !history.trim() || history.length > policy.max_history_characters) return null
  history = sequentialHistory(history)
  if (hasSeparateDetails(history)) return null
  history = retractSymptoms(history, message)
  const text = message.trim().toLowerCase().replace(new RegExp(policy.correction_prefix), '').replace(new RegExp(policy.onset_connector, 'g'), '; ')
  let score = scoreStatement(text, 'ASK_SEVERITY')
  let onset = durationReply(text, 'ASK_DURATION', durationDetector)
  // A clear whole correction belongs to its existing parser, not an unclear suffix.
  if ((score && score.score !== null) || (onset && !onset.unclear)) return null
  const finish = (facts, fields) => !facts || facts.length > policy.max_history_characters || hasSeparateDetails(facts) ? null : { facts, fields }
  const both = retainedHistory(history, ['severity', 'duration'], source)
  const combined = initialUncertainty(`${both}; ${text}`, 'ASK_SYMPTOMS', durationDetector)
  if (combined && !combined.facts.match(scoreHistory) && !durationDetector(combined.facts)) return finish(combined.facts, ['severity', 'duration'])
  const trailing = text.match(trailingOnset)
  if (trailing) {
    const head = text.slice(0, trailing.index).trim().replace(/[;,]$/, '').trim()
    const uncertain = unknownScore(head, durationDetector)
    if (uncertain && durationDetector(trailing[1])) {
      return finish([both, uncertain.facts, trailing[1]].filter(Boolean).join('; '), ['severity'])
    }
  }
  const mixedOnset = initialDuration(text, 'ASK_SYMPTOMS', durationDetector, { allowScoreDetails: true })
  if (mixedOnset?.answer.unclear && !unknownScore(mixedOnset.facts, durationDetector)
      && mixedOnset.facts.match(scoreHistory)?.length === 1) {
    return finish(`${both}; ${mixedOnset.facts}`, ['duration'])
  }
  if ((score && score.score === null) || scoreAmbiguity(text, 'ASK_SEVERITY')) return finish(retainedHistory(history, ['severity'], source), ['severity'])
  score = initialScore(text, 'ASK_SYMPTOMS', { allowInline: true })
  if (score && score.score === null && !score.facts.match(scoreHistory)) return finish(`${retainedHistory(history, ['severity'], source)}; ${score.facts}`, ['severity'])
  if (onset?.unclear) return finish(retainedHistory(history, ['duration'], source), ['duration'])
  onset = initialDuration(text, 'ASK_SYMPTOMS', durationDetector)
  if (onset?.answer.unclear && !durationDetector(onset.facts)) return finish(`${retainedHistory(history, ['duration'], source)}; ${onset.facts}`, ['duration'])
  return null
}
