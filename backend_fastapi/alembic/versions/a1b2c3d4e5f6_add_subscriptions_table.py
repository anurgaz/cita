"""Add subscriptions table

Revision ID: a1b2c3d4e5f6
Revises: 77b6e1bdd461
Create Date: 2024-02-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = '77b6e1bdd461'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create enum types (ignore if exists)
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE subscriptioncontexttype AS ENUM ('CLIENT_PHONE', 'PROVIDER_BUSINESS', 'CLIENT_BOOKING');
        EXCEPTION WHEN duplicate_object THEN null;
        END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            CREATE TYPE subscriptionchannel AS ENUM ('TELEGRAM', 'WHATSAPP', 'SMS');
        EXCEPTION WHEN duplicate_object THEN null;
        END $$;
    """)

    # Create subscriptions table (using raw SQL for IF NOT EXISTS)
    op.execute("""
        CREATE TABLE IF NOT EXISTS subscriptions (
            id VARCHAR PRIMARY KEY,
            telegram_chat_id VARCHAR NOT NULL,
            context_type subscriptioncontexttype NOT NULL,
            context_ref VARCHAR NOT NULL,
            channel subscriptionchannel NOT NULL DEFAULT 'TELEGRAM',
            is_active BOOLEAN NOT NULL DEFAULT true,
            "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
    """)

    # Add missing columns if table already exists without them
    op.execute('ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW();')
    op.execute('ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW();')

    # Create indexes (ignore if exists)
    op.execute("CREATE INDEX IF NOT EXISTS ix_subscriptions_telegram_chat_id ON subscriptions (telegram_chat_id);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_subscriptions_context_ref ON subscriptions (context_ref);")


def downgrade() -> None:
    op.drop_index('ix_subscriptions_context_ref', table_name='subscriptions')
    op.drop_index('ix_subscriptions_telegram_chat_id', table_name='subscriptions')
    op.drop_table('subscriptions')
    op.execute("DROP TYPE subscriptionchannel")
    op.execute("DROP TYPE subscriptioncontexttype")
