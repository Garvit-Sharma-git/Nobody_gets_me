"""Free sessions: three a month, counted when the AI lays a session out."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import case, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncEngine

from app.config import FREE_SESSIONS_PER_MONTH
from app.db import User
from app.errors import ApiError


def month_key(now: datetime | None = None) -> str:
    return (now or datetime.now(UTC)).strftime("%Y-%m")


def next_reset(now: datetime | None = None) -> str:
    now = now or datetime.now(UTC)
    year, month = (now.year + 1, 1) if now.month == 12 else (now.year, now.month + 1)
    return f"{year}-{month:02}-01"


def limit_error() -> ApiError:
    return ApiError(
        402,
        "free_limit_reached",
        "This month's free sessions are used up.",
        limit=FREE_SESSIONS_PER_MONTH,
        resetsOn=next_reset(),
    )


async def check_can_start(engine: AsyncEngine, user_id: uuid.UUID) -> None:
    """Stops a new session before it starts, so nobody meets the limit halfway through one."""
    async with engine.connect() as db:
        user = (
            await db.execute(select(User.plan, User.month, User.used).where(User.id == user_id))
        ).one_or_none()
    if (
        user
        and user.plan != "plus"
        and user.month == month_key()
        and user.used >= FREE_SESSIONS_PER_MONTH
    ):
        raise limit_error()


async def count_session(engine: AsyncEngine, user_id: uuid.UUID) -> str:
    """
    Counts a session and returns its month, or raises when none are left. It's one statement, so
    two requests at the same moment can't both take the last session.
    """
    month = month_key()
    statement = (
        insert(User)
        .values(id=user_id, month=month, used=1)
        .on_conflict_do_update(
            index_elements=[User.id],
            set_={"month": month, "used": case((User.month == month, User.used + 1), else_=1)},
            where=or_(
                User.plan == "plus", User.month != month, User.used < FREE_SESSIONS_PER_MONTH
            ),
        )
        .returning(User.used)
    )
    async with engine.begin() as db:
        if (await db.execute(statement)).one_or_none() is None:
            raise limit_error()
    return month


async def give_back(engine: AsyncEngine, user_id: uuid.UUID, month: str) -> None:
    """Undoes a count when the AI couldn't lay the session out."""
    async with engine.begin() as db:
        await db.execute(
            update(User)
            .where(User.id == user_id, User.month == month)
            .values(used=func.greatest(User.used - 1, 0))
        )
