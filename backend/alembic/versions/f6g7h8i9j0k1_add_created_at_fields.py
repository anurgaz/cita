"""add created_at fields to business and booking

Revision ID: f6g7h8i9j0k1
Revises: e5f6g7h8i9j0
Create Date: 2025-02-08 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f6g7h8i9j0k1'
down_revision: Union[str, None] = 'e5f6g7h8i9j0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add created_at to businesses table
    op.add_column('businesses', sa.Column('created_at', sa.DateTime(), nullable=True))
    # Set default value for existing rows
    op.execute("UPDATE businesses SET created_at = NOW() WHERE created_at IS NULL")

    # Add created_at to bookings table
    op.add_column('bookings', sa.Column('created_at', sa.DateTime(), nullable=True))
    # Set default value for existing rows
    op.execute("UPDATE bookings SET created_at = NOW() WHERE created_at IS NULL")


def downgrade() -> None:
    op.drop_column('bookings', 'created_at')
    op.drop_column('businesses', 'created_at')
