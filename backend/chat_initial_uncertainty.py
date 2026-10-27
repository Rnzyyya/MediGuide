"""Compose bounded intake parsers without assigning either uncertain detail."""
from chat_initial_duration import initial_duration
from chat_initial_score import initial_score


def initial_uncertainty(message, stage, duration_detector):
    onset = initial_duration(message, stage, duration_detector, allow_score_details=True)
    if not onset or onset['answer']['unclear'] is not True:
        return None
    score = initial_score(onset['facts'], stage, allow_inline=True)
    if not score or score['score'] is not None:
        return None
    return {'facts': score['facts'], 'duration_answer': onset['answer']}
