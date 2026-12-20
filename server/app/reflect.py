"""
The `reflect` endpoint's four actions. Each one checks the person's words for a crisis before
anything else, then asks the AI, then holds the answer to the app's contract and tone rules.
"""

import re
import uuid
from collections.abc import Callable
from html import escape

from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine

from app import limits, prompts, usage
from app.ai import AiClient, ai_unavailable
from app.errors import crisis_error
from app.masking import mask_sensitive
from app.prompts import AiModel
from app.safety import detect_safety_concern
from app.schemas import (
    AddedLine,
    Assumption,
    ChosenStep,
    ClarifyRequest,
    ClarityResponse,
    DraftRequest,
    DraftResponse,
    FollowUp,
    FollowUpsRequest,
    FollowUpsResponse,
    Model,
    Trap,
    UnderstandRequest,
    UnderstandResponse,
    js_length,
)
from app.tone import breaks_tone

AnyRequest = FollowUpsRequest | ClarifyRequest | DraftRequest | UnderstandRequest

TRY_AGAIN = (
    "\n\nAn earlier answer labeled someone, judged them or told them what to do. Follow the tone "
    "rules exactly this time."
)


def persons_words(request: AnyRequest) -> list[str]:
    """Everything in a request that the person wrote."""
    match request:
        case FollowUpsRequest():
            return [request.text]
        case ClarifyRequest():
            return [request.text, *(pair.answer for pair in request.answers)]
        case DraftRequest():
            return [request.draft, *([request.next_step.note] if request.next_step else [])]
        case UnderstandRequest():
            return [request.reply]


def shorten(text: str, limit: int) -> str:
    text = text.strip()
    if js_length(text) <= limit:
        return text
    while js_length(text) > limit - 1:
        text = text[:-1]
    return f"{text.rstrip()}…"


def lines(texts: list[str], count: int) -> list[str]:
    return [shorten(text, 200) for text in texts if text.strip()][:count]


def tag(name: str, text: str) -> str:
    """The person's words in a tag they can't close themselves."""
    return f"<{name}>\n{escape(mask_sensitive(text), quote=False)}\n</{name}>"


def _plain(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("’", "'").replace("‘", "'")).strip(' .!?…"“”').lower()


class Reflect:
    def __init__(self, engine: AsyncEngine, redis: Redis, ai: AiClient):
        self._engine = engine
        self._redis = redis
        self._ai = ai

    async def handle(self, user_id: uuid.UUID, request: AnyRequest) -> Model:
        words = persons_words(request)
        # First, so help is never held back by a limit, a plan or an outage.
        if any(detect_safety_concern(text) == "crisis" for text in [*words, "\n".join(words)]):
            raise crisis_error()
        await limits.limit_requests(self._redis, user_id)
        match request:
            case FollowUpsRequest():
                await usage.check_can_start(self._engine, user_id)
                return await self._follow_ups(request)
            case ClarifyRequest():
                return await self._counted_clarify(user_id, request)
            case DraftRequest():
                return await self._draft(request)
            case UnderstandRequest():
                return await self._understand(request)

    async def _ask[T: AiModel](
        self,
        task: str,
        content: str,
        answer: type[T],
        breaks: Callable[[T], bool],
        effort: str = "low",
    ) -> T:
        """Asks, and asks once more if the answer breaks the tone rules."""
        for attempt in (content, content + TRY_AGAIN):
            result = await self._ai.ask(task, attempt, answer, effort)
            if result.safety == "crisis":
                raise crisis_error()
            if not breaks(result):
                return result
        raise ai_unavailable()

    async def _follow_ups(self, request: FollowUpsRequest) -> FollowUpsResponse:
        result = await self._ask(
            prompts.FOLLOW_UPS,
            tag("shared", request.text),
            prompts.AiFollowUps,
            lambda it: breaks_tone([s for q in it.questions for s in (q.text, q.why)], [], ""),
        )
        return FollowUpsResponse(
            questions=[
                FollowUp(text=shorten(q.text, 200), why=shorten(q.why, 120))
                for q in result.questions
                if q.text.strip()
            ][:2]
        )

    async def _counted_clarify(
        self, user_id: uuid.UUID, request: ClarifyRequest
    ) -> ClarityResponse:
        month = None
        if not await limits.already_counted(self._redis, user_id, request.session_id):
            month = await usage.count_session(self._engine, user_id)
        try:
            clarity = await self._clarify(request)
        except BaseException:
            if month:
                await usage.give_back(self._engine, user_id, month)
            raise
        await limits.remember_counted(self._redis, user_id, request.session_id)
        return clarity

    async def _clarify(self, request: ClarifyRequest) -> ClarityResponse:
        words = "\n".join(persons_words(request))
        answers = [
            f"{tag('question', pair.question)}\n{tag('answer', pair.answer)}"
            for pair in request.answers
        ]
        result = await self._ask(
            prompts.CLARIFY,
            "\n".join([tag("shared", request.text), *answers]),
            prompts.AiClarity,
            lambda it: breaks_tone(
                [it.title, *it.unknowns, *it.perspectives, it.honest_question, it.reflection],
                [it.summary, *it.facts, *(a.text for a in it.assumptions)],
                words,
            ),
            effort="medium",
        )
        # The patterns have the last word: the AI can add a concern but never remove one.
        abuse = result.safety == "abuse" or detect_safety_concern(words) == "abuse"
        title, summary, question = (
            result.title.strip(),
            result.summary.strip(),
            result.honest_question.strip(),
        )
        if not (title and summary and question):
            raise ai_unavailable()
        return ClarityResponse(
            title=shorten(title, 60),
            summary=shorten(summary, 240),
            topic=result.topic,
            feelings=list(dict.fromkeys(result.feelings))[:3],
            needs=list(dict.fromkeys(result.needs))[:3],
            facts=lines(result.facts, 6),
            assumptions=[
                Assumption(text=shorten(a.text, 200), trap=self._trap(a.trap, words))
                for a in result.assumptions
                if a.text.strip()
            ][:6],
            unknowns=lines(result.unknowns, 4),
            perspectives=[] if abuse else lines(result.perspectives, 3),
            honest_question=shorten(question, 200),
            concern="abuse" if abuse else None,
            reflection=shorten(result.reflection, 200),
        )

    @staticmethod
    def _trap(trap: prompts.AiTrap | None, words: str) -> Trap | None:
        """A thinking habit must quote the person. If the quote isn't theirs, it's dropped."""
        if trap is None or not _plain(trap.quote):
            return None
        theirs = _plain(trap.quote) in _plain(mask_sensitive(words))
        return Trap(id=trap.id, quote=trap.quote.strip()) if theirs else None

    async def _draft(self, request: DraftRequest) -> DraftResponse:
        content = f"Style: {request.style}\n{tag('draft', request.draft)}"
        if request.next_step:
            content += f"\nTheir chosen next step: {request.next_step.kind}"
            if request.next_step.note.strip():
                content += f"\n{tag('note', request.next_step.note)}"
        result = await self._ask(
            prompts.DRAFT,
            content,
            prompts.AiDraft,
            # The message is the person speaking; only the tip is the app.
            lambda it: breaks_tone([], [it.message, it.tip], request.draft),
        )
        if not result.message.strip():
            raise ai_unavailable()
        return DraftResponse(message=shorten(result.message, 1000), tip=shorten(result.tip, 160))

    async def _understand(self, request: UnderstandRequest) -> UnderstandResponse:
        content = [f"Step: {request.step}"]
        if request.step == "feelings":
            content.append(f"Feelings shown: {', '.join(request.feelings) or 'none'}")
            content.append(f"Needs shown: {', '.join(request.needs) or 'none'}")
        if request.step == "perspectives":
            shown = enumerate(request.perspectives, start=1)
            content.append(tag("perspectives", "\n".join(f"{n}. {text}" for n, text in shown)))
        content.append(tag("reply", request.reply))
        heard = await self._ask(
            prompts.UNDERSTAND,
            "\n".join(content),
            prompts.AiUnderstanding,
            lambda it: breaks_tone([], [it.add.text] if it.add else [], request.reply),
        )

        # Only what this step asked about counts, so a stray field can't change something else.
        answer = UnderstandResponse(
            agrees=heard.agrees,
            feelings=None,
            needs=None,
            add=None,
            perspective=None,
            next_step=None,
        )
        match request.step:
            case "feelings":
                if heard.feelings is not None:
                    answer.feelings = list(dict.fromkeys(heard.feelings))[:3]
                if heard.needs is not None:
                    answer.needs = list(dict.fromkeys(heard.needs))[:3]
            case "sort":
                if heard.add and heard.add.text.strip():
                    answer.add = AddedLine(side=heard.add.side, text=shorten(heard.add.text, 200))
            case "perspectives":
                if heard.perspective and 1 <= heard.perspective <= len(request.perspectives):
                    answer.perspective = heard.perspective - 1
            case "next-step":
                if heard.next_step:
                    answer.next_step = ChosenStep(
                        kind=heard.next_step.kind, note=shorten(heard.next_step.note, 140)
                    )
        return answer
