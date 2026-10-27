import assert from 'node:assert/strict'
import test from 'node:test'
import { fallbackOrthopedicReply as reply } from '../src/services/chatEngine.js'
import { getSeverityGuidance } from '../src/services/orthopedicKnowledge.js'
import { createChatFeedbackContext } from '../src/services/chatFeedback.js'
import { withGuidanceQuestion, followupReply } from '../src/services/chatFollowup.js'

const labels = {
  english: { mild: 'Mild', moderate: 'Moderate', severe: 'Severe', acute: 'Today or recent', days: 'A few days', chronic: 'A week or longer, or recurring' },
  filipino: { mild: 'Banayad', moderate: 'Katamtaman', severe: 'Malubha', acute: 'Ngayon o kamakailan', days: 'Ilang araw', chronic: 'Isang linggo o higit pa, o paulit-ulit' },
}
const questions = {
  english: { self_care: 'What can I do?', avoid: 'What should I avoid?', seek_care: 'When should I see a doctor?' },
  filipino: { self_care: 'Ano ang pwede kong gawin?', avoid: 'Ano ang dapat kong iwasan?', seek_care: 'Kailan ako dapat magpatingin?' },
}
const onsets = {
  english: { acute: 'just now', days: 'three days ago', chronic: 'two weeks ago' },
  filipino: { acute: 'ngayon lang', days: 'tatlong araw na', chronic: 'dalawang linggo na' },
}
function assessed(language, score, duration) {
  const text = language === 'english'
    ? `My right knee hurts ${score}/10. It started ${onsets[language][duration]}.`
    : `Masakit ang kanang tuhod ko ${score}/10 ${onsets[language][duration]}.`
  let result = reply(text, { preferred_language: language })
  if (result.newState.stage === 'ASK_SAFETY') result = reply(language === 'english' ? 'No' : 'Wala', result.newState)
  assert.equal(result.newState.stage, 'GUIDANCE')
  assert.equal(result.newState.duration, duration)
  return result
}

for (const language of ['english', 'filipino']) {
  for (const [score, severity] of [[2, 'mild'], [5, 'moderate'], [8, 'severe']]) {
    for (const duration of ['acute', 'days', 'chronic']) {
      test(`${language} ${severity}/${duration}: contextual actions and follow-ups preserve priority and confirmed facts`, () => {
        const initial = assessed(language, score, duration)
        assert.equal(initial.newState.severity, severity)
        const recommended = severity === 'severe' || duration === 'chronic' ? 'seek_care' : 'self_care'
        assert.ok(initial.showChips.includes(questions[language][recommended]))
        const saved = structuredClone(initial.newState)
        const priority = getSeverityGuidance(severity, false, language).message
        for (const topic of ['self_care', 'avoid', 'seek_care']) {
          const result = reply(questions[language][topic], initial.newState)
          assert.match(result.botReply, /<p class="chat-followup-context">/)
          assert.ok(result.botReply.includes(labels[language][severity]))
          assert.ok(result.botReply.includes(labels[language][duration]))
          assert.equal(result.botReply.match(/<li>(.*?)<\/li>/)?.[1], priority)
          assert.equal(result.newState.stage, 'GUIDANCE')
          assert.equal(result.newState.severity, severity)
          assert.equal(result.newState.duration, duration)
          assert.deepEqual(result.newState.affected_body_parts, ['knee'])
          assert.equal(result.newState.side, 'right')
          assert.equal(result.newState.original_message, saved.original_message)
          assert.equal(result.navigateTo, undefined)
          if (topic === recommended) assert.ok(!result.showChips.includes(questions[language][topic]))
          assert.equal(createChatFeedbackContext(result.newState, 'fallback', result.botReply), null)
        }
        assert.deepEqual(initial.newState, saved)
      })
    }
  }
}

test('ordinary follow-ups distinguish known onset buckets rather than repeating identical replies', () => {
  for (const language of ['english', 'filipino']) {
    const responses = ['acute', 'days', 'chronic'].map(duration => reply(
      questions[language].self_care, assessed(language, 5, duration).newState,
    ).botReply)
    assert.equal(new Set(responses).size, 3)
  }
})

test('recent severe symptoms still require safety screening before ordinary follow-ups', () => {
  for (const language of ['english', 'filipino']) {
    const initial = reply('My knee hurts 8/10 and started today', { preferred_language: language })
    assert.equal(initial.newState.stage, 'ASK_SAFETY')
    assert.ok(!initial.showChips.includes(questions[language].self_care))
    const followup = reply(questions[language].self_care, initial.newState)
    assert.equal(followup.newState.stage, 'ASK_SAFETY')
    assert.doesNotMatch(followup.botReply, /chat-followup-context|chat-guidance-details/)
    const warning = reply('I cannot breathe', initial.newState)
    assert.equal(warning.isEmergency, true)
    assert.doesNotMatch(warning.botReply, /chat-followup-context|chat-guidance-details/)
  }
})

test('contextual questions do not appear for incomplete, uncertain, unresolved or unsafe state', () => {
  const state = assessed('english', 5, 'days').newState
  const base = ['Book appointment', 'Describe new symptoms', 'Clinic info']
  for (const changes of [
    { stage: 'ASK_SEVERITY' }, { stage: 'ASK_DURATION' }, { stage: 'ASK_SAFETY' },
    { severity: undefined }, { duration: undefined }, { severity: 'invalid' }, { duration: 'invalid' },
    { severity_uncertain: true }, { duration_uncertain: true }, { safety_screen: 'joint_infection' },
    { safety_outcome: 'urgent' }, { safety_outcome: 'uncertain' },
    { focus_required: true }, { reference_required: true },
    { affected_body_parts: [] }, { affected_body_parts: ['knee', 'wrist'] },
  ]) assert.deepEqual(withGuidanceQuestion(base, { ...state, ...changes }, 'english'), base)
  assert.deepEqual(withGuidanceQuestion(base, null, 'english'), base)
  assert.deepEqual(withGuidanceQuestion([], state, 'english'), [])
  const saved = structuredClone(state)
  const once = withGuidanceQuestion(base, state, 'english')
  assert.deepEqual(withGuidanceQuestion(once, state, 'english'), once)
  assert.deepEqual(withGuidanceQuestion(base, state, 'english', ['self_care', 'seek_care']), base)
  assert.deepEqual(base, ['Book appointment', 'Describe new symptoms', 'Clinic info'])
  assert.deepEqual(state, saved)
})

test('unknown details remain uncertain and never gain a confident context or self-care plan', () => {
  for (const language of ['english', 'filipino']) {
    const start = reply('My knee hurts 5/10', { preferred_language: language })
    const unsure = reply(language === 'english' ? "I don't know" : 'Hindi ko alam', start.newState)
    const result = reply(questions[language].self_care, unsure.newState)
    assert.equal(result.newState.duration, undefined)
    assert.equal(result.newState.duration_uncertain, true)
    assert.doesNotMatch(result.botReply, /chat-followup-context|<li>/)
    assert.ok(!result.showChips.includes(questions[language].self_care))
  }
})

test('mixed follow-up topics keep the priority first without duplicates or unsafe HTML', () => {
  const response = followupReply(['self_care', 'avoid', 'seek_care'], 'english', '<knee>',
    ['<activity>', 'Other advice', 'Last safety advice'], 'Existing priority')
  assert.equal(response.match(/<li>(.*?)<\/li>/)?.[1], 'Existing priority')
  assert.equal(response.match(/<li>Existing priority<\/li>/g)?.length, 1)
  assert.match(response, /&lt;knee&gt;/)
  assert.match(response, /&lt;activity&gt;/)
  assert.doesNotMatch(response, /<knee>|<activity>/)
})
