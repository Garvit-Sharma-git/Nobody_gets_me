"""
A last check on what the AI wrote. The prompt asks for the right tone; this makes sure labels and
verdicts never reach the screen.
"""

import re

LABELS = re.compile(
    r"\b(toxic|narciss\w*|gas-?light\w*|red flags?|avoidant|codependen\w*"
    r"|attachment (style|issue)\w*|(anxious|secure|disorganized|insecure)(ly)? attach\w*"
    r"|manipulat(or|ive)|abusers?|psycho\w*"
    r"|sociopath\w*|bipolar|borderline|disorder|diagnos\w*|control freak|clingy|needy|crazy)\b",
    re.IGNORECASE,
)
VERDICTS = re.compile(
    r"\b(over-?react\w*|(too |so |overly |over-?)sensitive|(being|so|too) (dramatic|irrational|paranoid)"
    r"|you (should(n['’]t)?|must|need to|have to|ought to)|as an ai)\b",
    re.IGNORECASE,
)


def breaks_tone(ours: list[str], echoed: list[str], words: str) -> bool:
    """
    Whether an answer breaks the tone rules. `ours` is the app speaking. `echoed` repeats the
    person, so "She called me toxic" may stay a fact, but only when they wrote the word.
    """
    said = words.lower()
    return any(LABELS.search(line) or VERDICTS.search(line) for line in ours) or any(
        match[0].lower() not in said for line in echoed for match in LABELS.finditer(line)
    )
