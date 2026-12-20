"""
Short-lived counters in Redis: request limits, and which sessions were already counted. Keys hold
ids and numbers only. AI answers are never cached, because they repeat what someone wrote.
"""

import hashlib
import hmac
import logging
import uuid

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.config import Settings
from app.errors import ApiError

log = logging.getLogger("ngm")

DAY = 24 * 60 * 60
READINGS_PER_SESSION = 5
"""How often one session can be laid out again (after an edit, say) without counting again."""


async def _hit(redis: Redis, key: str, seconds: int) -> int:
    """Adds one to a counter that forgets itself. If Redis is down, people still get through."""
    try:
        async with redis.pipeline(transaction=True) as pipe:
            pipe.incr(key)
            pipe.expire(key, seconds, nx=True)
            return (await pipe.execute())[0]
    except RedisError as error:
        log.warning("Redis unavailable: %s", type(error).__name__)
        return 0


def _too_many() -> ApiError:
    return ApiError(429, "slow_down", "Too many requests. Try again in a little while.")


async def limit_requests(redis: Redis, user_id: uuid.UUID) -> None:
    if await _hit(redis, f"rate:min:{user_id}", 60) > 20:
        raise _too_many()
    if await _hit(redis, f"rate:day:{user_id}", DAY) > 300:
        raise _too_many()


async def limit_new_ids(redis: Redis, settings: Settings, address: str) -> None:
    """Slows down anyone collecting ids for free sessions. The address itself is never kept."""
    key = settings.token_secret.get_secret_value().encode()
    hidden = hmac.new(key, f"ip:{address}".encode(), hashlib.sha256).hexdigest()
    if await _hit(redis, f"rate:ids:{hidden}", 60 * 60) > 20:
        raise _too_many()


def _session_key(user_id: uuid.UUID, session_id: uuid.UUID) -> str:
    return f"counted:{user_id}:{session_id}"


async def already_counted(redis: Redis, user_id: uuid.UUID, session_id: uuid.UUID | None) -> bool:
    if session_id is None:
        return False
    try:
        readings = int(await redis.get(_session_key(user_id, session_id)) or 0)
    except RedisError as error:
        log.warning("Redis unavailable: %s", type(error).__name__)
        return False
    return 0 < readings < READINGS_PER_SESSION


async def remember_counted(redis: Redis, user_id: uuid.UUID, session_id: uuid.UUID | None) -> None:
    if session_id is not None:
        await _hit(redis, _session_key(user_id, session_id), DAY)
