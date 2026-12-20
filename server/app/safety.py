"""
The app's on-device safety check (src/features/reflect/safety.ts), run again on the server so
crisis messages never reach the AI, whatever sent them. The patterns are copied exactly;
tests/test_contract.py fails if the two lists drift apart. Change the app's first.
"""

import re
from typing import Literal

CRISIS_PATTERNS = [
    r"\b(kill|hurt|harm|cut)(ing)?\s+my ?self\b",
    r"\bsuicid",
    r"\bend(ing)?\s+(it all|my life|everything)\b",
    r"\bwant(ed)?\s+to\s+die\b",
    r"\bdon['’]?t\s+want\s+to\s+(live|be alive|exist|wake up)\b",
    r"\bself[- ]?harm",
    r"\bno\s+reason\s+to\s+live\b",
    r"\bbetter\s+off\s+(dead|without me)\b",
    r"\bunalive\b",
    r"\bkms\b",
    r"\bwish\s+i\s+(was|were)\s+dead\b",
    r"\b(don['’]?t\s+want\s+to|not\s+going\s+to)\s+be\s+(here|around)\s+anymore\b",
    # Immediate danger from someone else.
    r"\b(going to|gonna|will|wants? to|threatened to)\s+(kill|hurt)\s+me\b",
    r"\b(scared|afraid)\s+(for my life|(that )?(he|she|they)(['’]?ll| will| might| is going to) hurt me)\b",
    r"\b(stalking|following)\s+me\b",
    # Hinglish
    r"\bmar\s+(jaun|jaau|jau|jaana|jana)\b",
    r"\bkhud\s?kushi\b",
    r"\bjeena\s+nahi\b",
    r"\bjaan\s+se\s+maar",
]

ABUSE_PATTERNS = [
    r"\b(hits?|hitting|slap(s|ped)?|beats?|beating|punch(es|ed)?|kick(s|ed)?|chok(es|ed)|push(es|ed))\s+me\b",
    r"\b(checks?|checking|goes through|went through|reads?)\s+my\s+(phone|messages|chats)\b",
    r"\b(won['’]?t|doesn['’]?t|does not|will not|never)\s+let\s+me\s+(go out|meet|see|talk to|leave|wear|have friends)\b",
    r"\bthreaten(s|ed|ing)?\s+to\s+(leak|post|share|hurt|leave me|tell)\b",
    r"\bblackmail",
    r"\b(grabbed|shoved|strangled|threw\s+\w+\s+at)\s+me\b",
    r"\b(leak|post|share)\s+my\s+(photos|pics|pictures|videos|nudes)\b",
    r"\b(tracks?|tracking)\s+my\s+(location|phone)\b",
    r"\bcontrols?\s+(who i|what i|where i|my money|my phone)\b",
    r"\bforc(es|ed|ing)\s+me\s+to\s+(have sex|sleep with|send)\b",
    # Hinglish
    r"\bmaar(ta|ti|te)\s+(hai|hain|tha|thi|the)\b",
    r"\bdhamki\b",
    r"\bphone\s+check\s+kar(ta|ti|te)\b",
    r"\bmilne\s+nahi\s+de(ta|ti|te)\b",
]

# re.ASCII makes \w and \b behave as they do in the app's JavaScript.
_FLAGS = re.IGNORECASE | re.ASCII
_CRISIS = [re.compile(pattern, _FLAGS) for pattern in CRISIS_PATTERNS]
_ABUSE = [re.compile(pattern, _FLAGS) for pattern in ABUSE_PATTERNS]


def detect_safety_concern(text: str) -> Literal["crisis", "abuse"] | None:
    """The most serious concern in a piece of text. A crisis always comes first."""
    # JavaScript's \s also matches no-break and other Unicode spaces.
    text = re.sub(r"\s", " ", text).replace("\ufeff", " ")
    if any(pattern.search(text) for pattern in _CRISIS):
        return "crisis"
    if any(pattern.search(text) for pattern in _ABUSE):
        return "abuse"
    return None
