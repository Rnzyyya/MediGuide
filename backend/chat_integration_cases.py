"""Strict development-fixture contract, never a production assessment rule."""
CHOICES = {
    'stage': ('ASK_SYMPTOMS', 'ASK_SEVERITY', 'ASK_DURATION', 'ASK_SAFETY', 'GUIDANCE'),
    'language': ('english', 'filipino'), 'side': (None, 'left', 'right', 'both'),
    'severity': (None, 'mild', 'moderate', 'severe'), 'duration': (None, 'acute', 'days', 'chronic'),
    'safety_screen': (None, 'nerve', 'spine', 'injury', 'joint_infection', 'leg_swelling', 'breathing'),
    'safety_outcome': (None, 'clear', 'urgent', 'uncertain'),
    'reference_clarifications': (None, 1),
    'focus_clarifications': (None, 1),
    'severity_clarifications': (None, 0, 1),
    'duration_clarifications': (None, 0, 1),
}
BOOLEANS = {'urgent', 'emergency', 'reference_required', 'focus_required', 'scope_focus', 'severity_uncertain', 'duration_uncertain', 'assessment', 'feedback', 'navigation'}
PRESERVED_FIELDS = {'original_message', 'stage', 'preferred_language', 'side', 'severity', 'duration', 'affected_body_parts',
                    'reference_required', 'focus_required', 'scope_focus', 'reference_clarifications', 'focus_clarifications',
                    'severity_clarifications', 'duration_clarifications', 'severity_uncertain', 'duration_uncertain',
                    'safety_screen', 'safety_screened', 'safety_outcome', 'safety_clarifications'}
LISTS = {'parts', 'contains', 'excludes', 'summary_contains', 'summary_excludes', 'original_contains', 'original_excludes', 'preserves'}
TRANSPORTS = {'api', 'unavailable', 'malformed', 'cooldown', 'recovery', 'warning'}


def validate_challenge(challenge):
    def require(valid, message):
        if not valid:
            raise ValueError(message)
    require(isinstance(challenge, dict) and set(challenge) == {'cases', 'status', 'version'}, 'Challenge fields')
    require(type(challenge['version']) is int and challenge['version'] == 1 and isinstance(challenge['status'], str), 'Challenge version/status')
    cases = challenge['cases']
    require(isinstance(cases, list) and len(cases) == 9, 'Nine conversations required')
    ids = set()
    cohorts = {'english': 0, 'filipino': 0, 'taglish': 0}
    for row in cases:
        require(isinstance(row, dict) and set(row) == {'id', 'cohort', 'language', 'turns'}, 'Case fields')
        require(row['id'] in {f'{prefix}-{family}' for prefix in ('EN', 'FIL', 'MIX') for family in 'ABC'} and row['id'] not in ids, 'Unique case ID')
        ids.add(row['id'])
        require(row['cohort'] in cohorts and row['language'] in CHOICES['language'], 'Case language/cohort')
        require(row['cohort'] == {'EN': 'english', 'FIL': 'filipino', 'MIX': 'taglish'}[row['id'].split('-')[0]], 'Case ID/cohort agreement')
        cohorts[row['cohort']] += 1
        require(isinstance(row['turns'], list) and 0 < len(row['turns']) <= 12, 'Case turns')
        for turn in row['turns']:
            require(isinstance(turn, dict) and set(turn) == {'message', 'transport', 'expect'}, 'Turn fields')
            require(isinstance(turn['message'], str) and bool(turn['message'].strip()) and len(turn['message']) <= 2000, 'Turn message')
            require(turn['transport'] in TRANSPORTS, 'Turn transport')
            expected = turn['expect']
            require(isinstance(expected, dict) and {'stage', 'parts', 'language', 'urgent', 'emergency'} <= set(expected), 'Required expectations')
            for field, value in expected.items():
                require(field in set(CHOICES) | BOOLEANS | LISTS, 'Unsupported expectation')
                if field in CHOICES:
                    require(value in CHOICES[field], 'Expectation choice')
                    if field in {'reference_clarifications', 'focus_clarifications', 'severity_clarifications', 'duration_clarifications'}:
                        require(value is None or type(value) is int, 'Expectation integer')
                elif field in BOOLEANS:
                    require(type(value) is bool, 'Expectation boolean')
                else:
                    require(isinstance(value, list) and (field == 'parts' or bool(value)), 'Expectation list')
                    require(len(value) <= 10 and all(isinstance(item, str) and item.strip() for item in value), 'Expectation list strings')
                    require(len(set(value)) == len(value), 'Duplicate expectation value')
                    if field == 'preserves':
                        require(set(value) <= PRESERVED_FIELDS, 'Unsupported preserved field')
    require(set(cohorts.values()) == {3}, 'Three conversations per cohort')
