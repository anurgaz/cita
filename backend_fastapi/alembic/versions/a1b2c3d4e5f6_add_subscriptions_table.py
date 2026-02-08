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
    # Create enum types first
    op.execute("CREATE TYPE subscriptioncontexttype AS ENUM ('CLIENT_PHONE', 'PROVIDER_BUSINESS', 'CLIENT_BOOKING')")
    op.execute("CREATE TYPE subscriptionchannel AS ENUM ('TELEGRAM', 'WHATSAPP', 'SMS')")

    # Create subscriptions table
    op.create_table(
        'subscriptions',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('telegram_chat_id', sa.String(), nullable=False),
        sa.Column('context_type', sa.Enum('CLIENT_PHONE', 'PROVIDER_BUSINESS', 'CLIENT_BOOKING', name='subscriptioncontexttype', create_type=False), nullable=False),
        sa.Column('context_ref', sa.String(), nullable=False),
        sa.Column('channel', sa.Enum('TELEGRAM', 'WHATSAPP', 'SMS', name='subscriptionchannel', create_type=False), nullable=False, server_default='TELEGRAM'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.PrimaryKeyConstraint('id')
    )

    # Create indexes
    op.create_index('ix_subscriptions_telegram_chat_id', 'subscriptions', ['telegram_chat_id'])
    op.create_index('ix_subscriptions_context_ref', 'subscriptions', ['context_ref'])


def downgrade() -> None:
    op.drop_index('ix_subscriptions_context_ref', table_name='subscriptions')
    op.drop_index('ix_subscriptions_telegram_chat_id', table_name='subscriptions')
    op.drop_table('subscriptions')
    op.execute("DROP TYPE subscriptionchannel")
    op.execute("DROP TYPE subscriptioncontexttype")
