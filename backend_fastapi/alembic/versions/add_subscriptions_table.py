"""Add subscriptions table

Revision ID: add_subscriptions
Revises: 77b6e1bdd461
Create Date: 2024-02-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'add_subscriptions'
down_revision: Union[str, None] = '77b6e1bdd461'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create enum types
    subscription_context_type = sa.Enum('CLIENT_PHONE', 'PROVIDER_BUSINESS', 'CLIENT_BOOKING', name='subscriptioncontexttype')
    subscription_channel = sa.Enum('TELEGRAM', 'WHATSAPP', 'SMS', name='subscriptionchannel')

    subscription_context_type.create(op.get_bind(), checkfirst=True)
    subscription_channel.create(op.get_bind(), checkfirst=True)

    # Create subscriptions table
    op.create_table(
        'subscriptions',
        sa.Column('id', sa.String(), nullable=False),
        sa.Column('telegram_chat_id', sa.String(), nullable=False),
        sa.Column('context_type', subscription_context_type, nullable=False),
        sa.Column('context_ref', sa.String(), nullable=False),
        sa.Column('channel', subscription_channel, nullable=False, server_default='TELEGRAM'),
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

    # Drop enum types
    sa.Enum(name='subscriptionchannel').drop(op.get_bind(), checkfirst=True)
    sa.Enum(name='subscriptioncontexttype').drop(op.get_bind(), checkfirst=True)
