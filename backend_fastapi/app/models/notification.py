from sqlalchemy import String, Boolean, Enum
from sqlalchemy.orm import Mapped, mapped_column
import uuid
import enum
from .base import Base

class SubscriptionContextType(str, enum.Enum):
    CLIENT_PHONE = "CLIENT_PHONE"
    PROVIDER_BUSINESS = "PROVIDER_BUSINESS"
    CLIENT_BOOKING = "CLIENT_BOOKING" # Legacy support

class SubscriptionChannel(str, enum.Enum):
    TELEGRAM = "TELEGRAM"
    WHATSAPP = "WHATSAPP"
    SMS = "SMS"

class Subscription(Base):
    __tablename__ = "subscriptions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    
    telegram_chat_id: Mapped[str] = mapped_column(String, index=True)
    
    context_type: Mapped[SubscriptionContextType] = mapped_column(Enum(SubscriptionContextType))
    context_ref: Mapped[str] = mapped_column(String, index=True) # Phone number or Business ID
    
    channel: Mapped[SubscriptionChannel] = mapped_column(Enum(SubscriptionChannel), default=SubscriptionChannel.TELEGRAM)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
