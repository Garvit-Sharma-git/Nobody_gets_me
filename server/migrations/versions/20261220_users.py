"""users"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("plan", sa.String(8), nullable=False, server_default="free"),
        sa.Column("plan_event_ms", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("month", sa.String(7), nullable=False),
        sa.Column("used", sa.Integer(), nullable=False, server_default="0"),
        sa.CheckConstraint("plan in ('free', 'plus')", name="users_plan_check"),
    )


def downgrade() -> None:
    op.drop_table("users")
