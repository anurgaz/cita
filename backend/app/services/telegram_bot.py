import httpx
from app.core.config import settings
from typing import Optional, List, Dict, Any, BinaryIO
from app.models.notification import Subscription
from io import BytesIO
import logging

logger = logging.getLogger(__name__)

TELEGRAM_API_URL = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}"

# Shared persistent HTTP client with connection pooling
_http_client: Optional[httpx.AsyncClient] = None


async def _get_client() -> httpx.AsyncClient:
    """Get or create the shared httpx client with connection reuse."""
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, connect=5.0),
            limits=httpx.Limits(max_connections=10, max_keepalive_connections=5),
        )
    return _http_client


class TelegramBotService:
    @staticmethod
    async def send_message(chat_id: str, text: str, inline_keyboard: Optional[List[List[Dict[str, Any]]]] = None):
        """
        Send a message to a Telegram chat.
        """
        payload = {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": "Markdown",
        }
        if inline_keyboard:
            payload["reply_markup"] = {"inline_keyboard": inline_keyboard}
            
        client = await _get_client()
        try:
            response = await client.post(f"{TELEGRAM_API_URL}/sendMessage", json=payload)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to send Telegram message to {chat_id}: {e}")
            return None

    @staticmethod
    async def edit_message(chat_id: str, message_id: int, text: str, inline_keyboard: Optional[List[List[Dict[str, Any]]]] = None):
        """
        Edit a previously sent message.
        """
        payload = {
            "chat_id": chat_id,
            "message_id": message_id,
            "text": text,
            "parse_mode": "Markdown",
        }
        if inline_keyboard:
            payload["reply_markup"] = {"inline_keyboard": inline_keyboard}
            
        client = await _get_client()
        try:
            response = await client.post(f"{TELEGRAM_API_URL}/editMessageText", json=payload)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to edit Telegram message {message_id} in {chat_id}: {e}")
            return None

    @staticmethod
    async def answer_callback_query(callback_query_id: str, text: Optional[str] = None):
        """
        Answer a callback query (stop loading spinner).
        """
        payload = {"callback_query_id": callback_query_id}
        if text:
            payload["text"] = text

        client = await _get_client()
        try:
            await client.post(f"{TELEGRAM_API_URL}/answerCallbackQuery", json=payload)
        except Exception as e:
            logger.error(f"Failed to answer callback {callback_query_id}: {e}")

    @staticmethod
    async def send_photo(chat_id: str, photo: BytesIO, caption: Optional[str] = None, filename: str = "qrcode.png"):
        """
        Send a photo to a Telegram chat.
        """
        client = await _get_client()
        try:
            files = {"photo": (filename, photo, "image/png")}
            data = {"chat_id": chat_id}
            if caption:
                data["caption"] = caption
                data["parse_mode"] = "Markdown"

            response = await client.post(
                f"{TELEGRAM_API_URL}/sendPhoto",
                files=files,
                data=data
            )
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"Failed to send photo to {chat_id}: {e}")
            return None

bot_service = TelegramBotService()
