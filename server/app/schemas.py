"""
The contract with the app (src/features/reflect/engine/schemas.ts and types.ts). Field names are
written in Python style and sent in the app's camelCase.
"""

import uuid
from typing import Annotated, Literal, get_args

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints
from pydantic.alias_generators import to_camel

FeelingId = Literal[
    "hurt", "left-out", "uncertain", "anxious", "sad", "lonely", "disappointed", "frustrated",
    "angry", "confused", "embarrassed", "guilty", "jealous", "overwhelmed", "hopeful",
]  # fmt: skip
NeedId = Literal[
    "safety", "reassurance", "clarity", "consistency", "respect", "closeness", "appreciation",
    "belonging", "honesty", "space", "fairness",
]  # fmt: skip
TrapId = Literal[
    "mind-reading", "fortune-telling", "worst-case", "always-never", "its-about-me",
    "all-or-nothing", "feelings-as-facts", "should",
]  # fmt: skip
Topic = Literal["friendship", "dating", "something-else"]
NextStepKind = Literal["ask", "wait", "express", "boundary", "let-go", "reflect"]
LineSide = Literal["known", "assumed"]

FEELINGS, NEEDS, TRAPS, TOPICS, NEXT_STEPS = map(
    get_args, (FeelingId, NeedId, TrapId, Topic, NextStepKind)
)


def js_length(text: str) -> int:
    """Length as the app counts it: an emoji is two or more."""
    return len(text.encode("utf-16-le")) // 2


def _text(max_length: int, min_length: int = 0):
    def check(value: str) -> str:
        if not min_length <= js_length(value) <= max_length:
            raise ValueError("wrong length")
        return value

    return Annotated[str, AfterValidator(check)]


class Model(BaseModel):
    # hide_input_in_errors keeps what people write out of error messages.
    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, hide_input_in_errors=True
    )


# What the app sends

Words = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=12_000)]


class Answer(Model):
    question: Annotated[str, StringConstraints(max_length=400)]
    answer: Words


class NextStep(Model):
    kind: NextStepKind
    note: Annotated[str, StringConstraints(max_length=1_000)]


class FollowUpsRequest(Model):
    action: Literal["follow-ups"]
    text: Words


class ClarifyRequest(Model):
    action: Literal["clarify"]
    text: Words
    answers: Annotated[list[Answer], Field(max_length=2)] = []
    session_id: uuid.UUID | None = None
    """Optional. A random id for the session, so laying it out again doesn't count twice."""


class DraftRequest(Model):
    action: Literal["draft"]
    style: Literal["calm", "shorter", "ask", "boundary"]
    draft: Words
    next_step: NextStep | None = None


class UnderstandRequest(Model):
    action: Literal["understand"]
    step: Literal["feelings", "sort", "perspectives", "next-step"]
    reply: Words
    feelings: Annotated[list[FeelingId], Field(max_length=15)] = []
    needs: Annotated[list[NeedId], Field(max_length=11)] = []
    perspectives: Annotated[
        list[Annotated[str, StringConstraints(max_length=400)]], Field(max_length=3)
    ] = []


ReflectRequest = Annotated[
    FollowUpsRequest | ClarifyRequest | DraftRequest | UnderstandRequest,
    Field(discriminator="action"),
]


# What the app gets back, with the same limits as schemas.ts

Line = _text(200, 1)


class FollowUp(Model):
    text: Line
    why: _text(120)


class FollowUpsResponse(Model):
    questions: Annotated[list[FollowUp], Field(max_length=2)]


class Trap(Model):
    id: TrapId
    quote: str


class Assumption(Model):
    text: Line
    trap: Trap | None


class ClarityResponse(Model):
    title: _text(60, 1)
    summary: _text(240, 1)
    topic: Topic
    feelings: Annotated[list[FeelingId], Field(max_length=3)]
    needs: Annotated[list[NeedId], Field(max_length=3)]
    facts: Annotated[list[Line], Field(max_length=6)]
    assumptions: Annotated[list[Assumption], Field(max_length=6)]
    unknowns: Annotated[list[Line], Field(max_length=4)]
    perspectives: Annotated[list[Line], Field(max_length=3)]
    honest_question: Line
    concern: Literal["abuse"] | None
    reflection: _text(200)


class DraftResponse(Model):
    message: _text(1000, 1)
    tip: _text(160)


class AddedLine(Model):
    side: LineSide
    text: Line


class ChosenStep(Model):
    kind: NextStepKind
    note: _text(140)


class UnderstandResponse(Model):
    agrees: bool
    feelings: Annotated[list[FeelingId], Field(max_length=3)] | None
    needs: Annotated[list[NeedId], Field(max_length=3)] | None
    add: AddedLine | None
    perspective: Annotated[int, Field(ge=0, le=2)] | None
    next_step: ChosenStep | None
