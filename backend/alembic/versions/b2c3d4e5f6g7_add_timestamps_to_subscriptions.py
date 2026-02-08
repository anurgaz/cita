"""Add timestamps to subscriptions

Revision ID: b2c3d4e5f6g7
Revises: a1b2c3d4e5f6
Create Date: 2024-02-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b2c3d4e5f6g7'
down_revision: Union[str, None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add timestamp columns if they don't exist
    op.execute('ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW();')
    op.execute('ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW();')


def downgrade() -> None:
    op.execute('ALTER TABLE subscriptions DROP COLUMN IF EXISTS "createdAt";')
    op.execute('ALTER TABLE subscriptions DROP COLUMN IF EXISTS "updatedAt";')
