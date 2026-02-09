"""Add reschedule_proposals table

Revision ID: g7h8i9j0k1l2
Revises: f6g7h8i9j0k1
Create Date: 2026-02-09

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'g7h8i9j0k1l2'
down_revision: Union[str, None] = 'f6g7h8i9j0k1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create enum type for reschedule status
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE reschedulestatus AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED');
        EXCEPTION WHEN duplicate_object THEN null;
        END $$;
    """)

    # Create reschedule_proposals table
    op.execute("""
        CREATE TABLE IF NOT EXISTS reschedule_proposals (
            id VARCHAR PRIMARY KEY,
            booking_id VARCHAR NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
            old_date TIMESTAMP NOT NULL,
            old_time VARCHAR NOT NULL,
            proposed_date TIMESTAMP NOT NULL,
            proposed_time VARCHAR NOT NULL,
            proposed_by VARCHAR NOT NULL,
            status reschedulestatus NOT NULL DEFAULT 'PENDING',
            created_at TIMESTAMP DEFAULT NOW(),
            expires_at TIMESTAMP NOT NULL,
            "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
    """)

    # Create index on booking_id
    op.execute("CREATE INDEX IF NOT EXISTS ix_reschedule_proposals_booking_id ON reschedule_proposals (booking_id);")


def downgrade() -> None:
    op.drop_index('ix_reschedule_proposals_booking_id', table_name='reschedule_proposals')
    op.drop_table('reschedule_proposals')
    op.execute("DROP TYPE IF EXISTS reschedulestatus")
