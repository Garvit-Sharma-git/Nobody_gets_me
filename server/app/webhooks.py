"""
RevenueCat tells the server when a plan starts or ends. Only the plan is kept: no prices, products
or store details. https://www.revenuecat.com/docs/integrations/webhooks
"""

import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncEngine

from app.config import Settings
from app.db import User
from app.usage import month_key

STARTS = {
    "INITIAL_PURCHASE",
    "RENEWAL",
    "UNCANCELLATION",
    "NON_RENEWING_PURCHASE",
    "SUBSCRIPTION_EXTENDED",
    "TEMPORARY_ENTITLEMENT_GRANT",
    "REFUND_REVERSED",
}
# Canceling, pausing or a failed payment doesn't end a plan that's already paid for. RevenueCat
# sends EXPIRATION when access really ends.
ENDS = {"EXPIRATION"}


def _ids(values: Any) -> list[uuid.UUID]:
    """The anonymous ids in a list, skipping the ones RevenueCat made up itself."""
    found = []
    for value in values if isinstance(values, list) else []:
        try:
            found.append(uuid.UUID(value))
        except (ValueError, TypeError, AttributeError):
            continue
    return found


async def _set_plan(db: AsyncConnection, user_id: uuid.UUID, plan: str, at_ms: int) -> None:
    statement = insert(User).values(id=user_id, plan=plan, plan_event_ms=at_ms, month=month_key())
    await db.execute(
        statement.on_conflict_do_update(
            index_elements=[User.id],
            set_={"plan": plan, "plan_event_ms": at_ms},
            # Deliveries can repeat or arrive late; an older event never undoes a newer one.
            where=User.plan_event_ms <= at_ms,
        )
    )


async def apply_event(engine: AsyncEngine, settings: Settings, event: dict[str, Any]) -> None:
    kind, at_ms = event.get("type"), event.get("event_timestamp_ms")
    if not isinstance(at_ms, int):
        return
    if event.get("environment") == "SANDBOX" and not settings.revenuecat_allow_sandbox:
        return

    if kind == "TRANSFER":
        giving, getting = _ids(event.get("transferred_from")), _ids(event.get("transferred_to"))
        async with engine.begin() as db:
            had_plus = await db.scalar(
                select(User.id).where(User.id.in_(giving), User.plan == "plus").limit(1)
            )
            if had_plus:
                for user_id in giving:
                    await _set_plan(db, user_id, "free", at_ms)
                for user_id in getting:
                    await _set_plan(db, user_id, "plus", at_ms)
        return

    if kind not in STARTS | ENDS:
        return
    if settings.plus_entitlement not in (event.get("entitlement_ids") or []):
        return
    aliases = event.get("aliases")
    users = _ids(
        [event.get("app_user_id"), event.get("original_app_user_id")]
        + (aliases if isinstance(aliases, list) else [])
    )
    if users:
        async with engine.begin() as db:
            await _set_plan(db, users[0], "plus" if kind in STARTS else "free", at_ms)
