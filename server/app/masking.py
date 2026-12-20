"""
The app's `maskSensitive` (src/features/reflect/mask.ts) again on the server, so contact details
and chat names never reach the AI even if a phone misses them.
"""

import re

_FLAGS = re.IGNORECASE | re.ASCII
EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", _FLAGS)
PHONE = re.compile(r"(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){9,12}\d", _FLAGS)
SENDER = re.compile(
    r"^(\s*(?:\[[^\]\n]{4,30}\]\s*|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}"
    r"(?:\s?[ap]\.?m\.?)?\s*-\s*)?)([^:\n[\]]{1,30}?):\s",
    _FLAGS | re.MULTILINE,
)
SELF = re.compile(r"(you|me|myself|main)", _FLAGS)


def _hide_sender(match: re.Match[str]) -> str:
    return match[0] if SELF.fullmatch(match[2].strip()) else f"{match[1]}Them: "


def mask_sensitive(text: str) -> str:
    # Phones write timestamps with no-break spaces, which \s only matches in the app's version.
    text = re.sub("[\u00a0\u202f]", " ", text)
    return PHONE.sub("[number]", EMAIL.sub("[email]", SENDER.sub(_hide_sender, text)))
