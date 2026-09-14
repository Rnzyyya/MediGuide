create table if not exists chatbot_feedback (
  id uuid primary key default gen_random_uuid(),
  rating text not null check (rating in ('helpful', 'needs_improvement')),
  reason text check (reason is null or reason in (
    'misunderstood_symptoms',
    'repetitive_questions',
    'guidance_too_generic',
    'language_issue',
    'unclear_next_step',
    'other'
  )),
  language text not null check (language in ('english', 'filipino')),
  care_category text check (care_category is null or care_category in (
    'joint', 'muscle', 'injury', 'bone', 'spine', 'nerve'
  )),
  affected_body_parts text[] not null default '{}',
  severity text check (severity is null or severity in (
    'mild', 'moderate', 'severe', 'uncertain'
  )),
  duration text check (duration is null or duration in (
    'acute', 'days', 'chronic', 'uncertain'
  )),
  response_source text not null check (response_source in ('flask', 'fallback')),
  assessment_schema_version smallint not null default 1 check (assessment_schema_version = 1),
  created_at timestamptz not null default now(),
  retention_until date not null default (current_date + interval '12 months')::date,
  check (
    (rating = 'helpful' and reason is null)
    or (rating = 'needs_improvement' and reason is not null)
  )
);

create index if not exists idx_chatbot_feedback_created_at
  on chatbot_feedback (created_at desc);
create index if not exists idx_chatbot_feedback_retention
  on chatbot_feedback (retention_until);

alter table chatbot_feedback enable row level security;

-- Intentionally no public RLS policy. Feedback is written and aggregated only
-- through the rate-limited backend, which does not store chat text or identity.
