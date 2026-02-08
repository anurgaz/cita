"""Add phone and notes columns to bookings table

Revision ID: d4e5f6g7h8i9
Revises: c3d4e5f6g7h8
Create Date: 2026-02-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd4e5f6g7h8i9'
down_revision: Union[str, None] = 'c3d4e5f6g7h8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add phone and notes columns to bookings table
    op.execute('''
        ALTER TABLE bookings
        ADD COLUMN IF NOT EXISTS phone VARCHAR DEFAULT '';
    ''')
    op.execute('''
        ALTER TABLE bookings
        ADD COLUMN IF NOT EXISTS notes TEXT;
    ''')


def downgrade() -> None:
    op.execute('ALTER TABLE bookings DROP COLUMN IF EXISTS phone;')
    op.execute('ALTER TABLE bookings DROP COLUMN IF EXISTS notes;')
