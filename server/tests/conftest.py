"""
Tests run against the real Postgres and Redis that ./dev.sh starts, in their own database, with
the AI provider replaced by canned answers at the network edge. Nothing leaves this computer.
"""

import copy
import json
from pathlib import Path

import httpx2
import psycopg
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from redis import Redis

from app.ai import AiClient
from app.config import Settings
from app.main import create_app

SERVER = Path(__file__).parent.parent
ADMIN = "postgresql://ngm:ngm@localhost:5433"
DATABASE = "ngm_test"
REDIS = "redis://localhost:6380/15"

SHARED = (
    "I texted my friend Sam on Tuesday asking if she wanted to hang out. She left me on read. "
    "She probably thinks I’m annoying."
)
CLARITY = {
    "safety": "none",
    "title": "Waiting on a reply",
    "summary": "I sent a message and haven’t heard back yet.",
    "topic": "friendship",
    "feelings": ["anxious", "uncertain"],
    "needs": ["reassurance"],
    "facts": ["I texted my friend on Tuesday", "She left me on read"],
    "assumptions": [
        {
            "text": "She thinks I’m annoying",
            "trap": {"id": "mind-reading", "quote": "She probably thinks I'm annoying"},
        }
    ],
    "unknowns": ["What’s going on in her day"],
    "perspectives": [
        "One possibility is that she read it at a busy moment.",
        "She may be pulling back, and it’s fair to want to know.",
    ],
    "honest_question": "Do you know why she hasn’t replied, or only that she hasn’t yet?",
    "reflection": "Waiting on a reply can make the silence feel loud.",
}
DRAFT = {"safety": "none", "message": "Hey, are we okay?", "tip": "Ask one open question."}
HEARD = {
    "safety": "none",
    "agrees": False,
    "feelings": None,
    "needs": None,
    "add": None,
    "perspective": None,
    "next_step": None,
}


class FakeProvider:
    """Stands in for the AI provider's API, so the real SDK and our handling of it are tested."""

    def __init__(self):
        self.requests: list[dict] = []
        self.answers: list[dict | int] = []
        self.stop_reason = "end_turn"

    def will_say(self, *answers: dict | int):
        self.answers = [copy.deepcopy(answer) for answer in answers]

    def sent(self) -> str:
        return "\n".join(request["messages"][0]["content"] for request in self.requests)

    def __call__(self, request: httpx2.Request) -> httpx2.Response:
        self.requests.append(json.loads(request.content))
        answer = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        if isinstance(answer, int):
            error = {"type": "api_error", "message": "provider broke"}
            return httpx2.Response(answer, json={"type": "error", "error": error})
        return httpx2.Response(
            200,
            json={
                "id": "msg_test",
                "type": "message",
                "role": "assistant",
                "model": "test",
                "content": [{"type": "text", "text": json.dumps(answer)}],
                "stop_reason": self.stop_reason,
                "stop_sequence": None,
                "usage": {"input_tokens": 1, "output_tokens": 1},
            },
        )


@pytest.fixture(scope="session")
def settings() -> Settings:
    with psycopg.connect(f"{ADMIN}/postgres", autocommit=True) as db:
        db.execute(f"drop database if exists {DATABASE} with (force)")
        db.execute(f"create database {DATABASE}")
    url = f"postgresql+psycopg://ngm:ngm@localhost:5433/{DATABASE}"
    config = Config(SERVER / "alembic.ini")
    config.attributes["url"] = url
    command.upgrade(config, "head")
    command.check(config)
    return Settings(
        _env_file=None,
        database_url=url,
        redis_url=REDIS,
        token_secret="t" * 32,
        anthropic_api_key="test-key",
        revenuecat_webhook_auth="Bearer hook",
        revenuecat_allow_sandbox=False,
        cors_origins=["http://localhost:8081"],
    )


@pytest.fixture
def provider() -> FakeProvider:
    return FakeProvider()


@pytest.fixture
def db(settings):
    with psycopg.connect(f"{ADMIN}/{DATABASE}", autocommit=True) as connection:
        connection.execute("truncate users")
        yield connection


@pytest.fixture
def client(settings, provider, db):
    with Redis.from_url(REDIS) as redis:
        redis.flushdb()
    http = httpx2.AsyncClient(transport=httpx2.MockTransport(provider))
    with TestClient(create_app(settings, AiClient(settings, http))) as client:
        yield client


class Phone:
    """One anonymous phone."""

    def __init__(self, client: TestClient):
        self.client = client
        issued = client.post("/v1/anonymous").json()
        self.id = issued["userId"]
        self.headers = {"Authorization": f"Bearer {issued['token']}"}

    def reflect(self, action: str, **payload):
        return self.client.post(
            "/functions/v1/reflect", json={"action": action, **payload}, headers=self.headers
        )


@pytest.fixture
def phone(client) -> Phone:
    return Phone(client)
