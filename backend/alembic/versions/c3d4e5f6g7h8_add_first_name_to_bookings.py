"""Add missing columns to bookings table

Revision ID: c3d4e5f6g7h8
Revises: b2c3d4e5f6g7
Create Date: 2026-02-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3d4e5f6g7h8'
down_revision: Union[str, None] = 'b2c3d4e5f6g7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add missing columns to bookings table
    op.execute('''
        ALTER TABLE bookings
        ADD COLUMN IF NOT EXISTS first_name VARCHAR DEFAULT '';
    ''')
    op.execute('''
        ALTER TABLE bookings
        ADD COLUMN IF NOT EXISTS phone VARCHAR DEFAULT '';
    ''')
    op.execute('''
        ALTER TABLE bookings
        ADD COLUMN IF NOT EXISTS notes TEXT;
    ''')


def downgrade() -> None:
    op.execute('ALTER TABLE bookings DROP COLUMN IF EXISTS first_name;')
    op.execute('ALTER TABLE bookings DROP COLUMN IF EXISTS phone;')
    op.execute('ALTER TABLE bookings DROP COLUMN IF EXISTS notes;')
