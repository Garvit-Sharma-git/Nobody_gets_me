"""Fails when the server and the app's TypeScript stop agreeing."""

import re
from pathlib import Path

import pytest
from conftest import CLARITY, SHARED

from app import config, safety, schemas

APP = Path(__file__).parent.parent.parent / "src" / "features"


def read(path: str) -> str:
    return (APP / path).read_text()


@pytest.mark.parametrize("name", ["CRISIS_PATTERNS", "ABUSE_PATTERNS"])
def test_safety_patterns_match_the_app(name):
    block = read("reflect/safety.ts").split(f"const {name}: RegExp[] = [")[1].split("\n];")[0]
    assert re.findall(r"^\s*/(.*)/i,$", block, re.M) == getattr(safety, name)


@pytest.mark.parametrize("name", ["FEELINGS", "NEEDS", "TRAPS", "TOPICS", "NEXT_STEPS"])
def test_ids_match_the_app(name):
    source = read("reflect/taxonomy.ts").split(f"export const {name}: ")[1]
    block = source.split("> = {\n", 1)[1].split("\n};")[0]
    assert tuple(re.findall(r"^  '?([a-z-]+)'?: \{", block, re.M)) == getattr(schemas, name)


def test_free_limit_matches_the_app():
    assert f"FREE_SESSIONS_PER_MONTH = {config.FREE_SESSIONS_PER_MONTH};" in read("plans/store.ts")


def test_clarify_returns_what_the_app_expects(phone, provider):
    provider.will_say(CLARITY)
    answer = phone.reflect("clarify", text=SHARED, answers=[])
    assert answer.status_code == 200
    body = answer.json()
    schema = read("reflect/engine/schemas.ts").split("claritySchema = z.object({")[1]
    assert set(body) == set(re.findall(r"^  (\w+)(?::|,)", schema.split("\n});")[0], re.M))
    assert body["honestQuestion"] == CLARITY["honest_question"]
    assert body["assumptions"][0]["trap"]["id"] == "mind-reading"
    assert body["concern"] is None
    assert len(body["perspectives"]) == 2


def test_long_answers_are_trimmed_to_the_apps_limits(phone, provider):
    long = "😀 word " * 100
    provider.will_say(
        CLARITY
        | {
            "title": long,
            "summary": long,
            "facts": [long] * 9,
            "unknowns": [long, " "] * 9,
            "perspectives": [long] * 9,
            "honest_question": long,
            "reflection": long,
            "feelings": ["sad", "sad", "hurt", "angry", "guilty"],
        }
    )
    body = phone.reflect("clarify", text=SHARED, answers=[]).json()
    assert schemas.js_length(body["title"]) <= 60
    assert schemas.js_length(body["summary"]) <= 240
    assert all(0 < schemas.js_length(line) <= 200 for line in body["facts"] + body["unknowns"])
    assert (len(body["facts"]), len(body["unknowns"]), len(body["perspectives"])) == (6, 4, 3)
    assert body["feelings"] == ["sad", "hurt", "angry"]


def test_at_most_two_follow_ups(phone, provider):
    question = {"text": "What happened?", "why": "It keeps the facts yours."}
    provider.will_say({"safety": "none", "questions": [question] * 4})
    assert phone.reflect("follow-ups", text=SHARED).json() == {"questions": [question] * 2}


def test_draft(phone, provider):
    provider.will_say({"safety": "none", "message": "Hey, are we okay?", "tip": "Ask one thing."})
    answer = phone.reflect(
        "draft", style="ask", draft="why do you NEVER reply", nextStep={"kind": "ask", "note": ""}
    )
    assert answer.json() == {"message": "Hey, are we okay?", "tip": "Ask one thing."}


HEARD = {
    "safety": "none",
    "agrees": True,
    "feelings": ["hurt"],
    "needs": None,
    "add": {"side": "known", "text": "She was at work"},
    "perspective": 2,
    "next_step": {"kind": "ask", "note": "I’ll just ask her"},
}


@pytest.mark.parametrize(
    ("step", "filled"),
    [
        ("feelings", {"feelings": ["hurt"]}),
        ("sort", {"add": {"side": "known", "text": "She was at work"}}),
        ("perspectives", {"perspective": 1}),
        ("next-step", {"nextStep": {"kind": "ask", "note": "I’ll just ask her"}}),
    ],
)
def test_understand_only_changes_what_the_step_asked_about(phone, provider, step, filled):
    provider.will_say(HEARD)
    empty = dict.fromkeys(["feelings", "needs", "add", "perspective", "nextStep"])
    answer = phone.reflect(
        "understand", step=step, reply="ok", feelings=[], needs=[], perspectives=["One.", "Two."]
    )
    assert answer.json() == {"agrees": True, **empty, **filled}


def test_a_perspective_that_was_never_shown_is_ignored(phone, provider):
    provider.will_say(HEARD | {"perspective": 3})
    answer = phone.reflect(
        "understand", step="perspectives", reply="the third", perspectives=["One.", "Two."]
    )
    assert answer.json()["perspective"] is None
