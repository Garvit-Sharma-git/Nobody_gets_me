"""
The only place that talks to the AI provider. Errors leave here without their message, because it
can contain what someone wrote.
"""

import logging

import anthropic
from pydantic import ValidationError

from app.config import Settings
from app.errors import ApiError
from app.prompts import TONE, AiModel

log = logging.getLogger("ngm")
# At debug level the SDK logs whole requests.
logging.getLogger("anthropic").setLevel(logging.WARNING)


def ai_unavailable() -> ApiError:
    return ApiError(502, "ai_unavailable", "Couldn't read this right now. Try again.")


class AiClient:
    def __init__(self, settings: Settings, http_client=None):
        key = settings.anthropic_api_key.get_secret_value()
        self._model = settings.ai_model
        self._client = (
            anthropic.AsyncAnthropic(
                api_key=key, timeout=45, max_retries=1, http_client=http_client
            )
            if key
            else None
        )

    async def ask[T: AiModel](self, task: str, content: str, answer: type[T], effort: str) -> T:
        if self._client is None:
            raise ApiError(503, "ai_not_configured", "Set ANTHROPIC_API_KEY in server/.env.")
        try:
            response = await self._client.beta.messages.parse(
                model=self._model,
                max_tokens=16_000,
                system=f"{TONE}\n{task}",
                messages=[{"role": "user", "content": content}],
                output_format=answer,
                output_config={"effort": effort},
                # If a safety classifier declines, the provider retries on its suggested model.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except ValidationError:
            log.warning("AI answer didn't match the schema")
            raise ai_unavailable() from None
        except anthropic.APIStatusError as error:
            log.warning("AI request failed: %s %s", type(error).__name__, error.status_code)
            raise ai_unavailable() from None
        except anthropic.APIError as error:
            log.warning("AI request failed: %s", type(error).__name__)
            raise ai_unavailable() from None
        if response.stop_reason != "end_turn" or response.parsed_output is None:
            log.warning("AI stopped early: %s", response.stop_reason)
            raise ai_unavailable()
        return response.parsed_output

    async def close(self) -> None:
        if self._client:
            await self._client.close()
