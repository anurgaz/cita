"""Add bookingstatus enum type and update column

Revision ID: e5f6g7h8i9j0
Revises: d4e5f6g7h8i9
Create Date: 2026-02-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6g7h8i9j0'
down_revision: Union[str, None] = 'd4e5f6g7h8i9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create the bookingstatus enum type if it doesn't exist
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE bookingstatus AS ENUM ('pending', 'confirmed', 'cancelled', 'completed', 'rejected');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """)

    # Update the status column to use the enum type
    # First check if it's already an enum
    op.execute("""
        DO $$
        BEGIN
            -- Only alter if the column is currently varchar/text
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_name = 'bookings' AND column_name = 'status'
                AND data_type IN ('character varying', 'text')
            ) THEN
                ALTER TABLE bookings
                ALTER COLUMN status TYPE bookingstatus
                USING status::bookingstatus;
            END IF;
        END $$;
    """)


def downgrade() -> None:
    # Convert back to varchar
    op.execute("""
        ALTER TABLE bookings
        ALTER COLUMN status TYPE VARCHAR
        USING status::text;
    """)
    # Drop the type
    op.execute("DROP TYPE IF EXISTS bookingstatus;")
