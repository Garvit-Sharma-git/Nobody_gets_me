import uuid

from sqlalchemy import BigInteger, CheckConstraint, Integer, String, Uuid
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class User(Base):
    """
    Everything the server keeps about a person: a random id, their plan and this month's count.
    Nothing they write belongs here, in any form.
    """

    __tablename__ = "users"
    __table_args__ = (CheckConstraint("plan in ('free', 'plus')", name="users_plan_check"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    plan: Mapped[str] = mapped_column(String(8), server_default="free")
    plan_event_ms: Mapped[int] = mapped_column(BigInteger, server_default="0")
    """When RevenueCat last changed the plan, so a late, older event can't undo a newer one."""
    month: Mapped[str] = mapped_column(String(7))
    """The month `used` counts, such as "2026-12" (UTC)."""
    used: Mapped[int] = mapped_column(Integer, server_default="0")


def create_engine(url: str) -> AsyncEngine:
    # hide_parameters keeps values out of database error messages.
    return create_async_engine(url, pool_pre_ping=True, hide_parameters=True)
