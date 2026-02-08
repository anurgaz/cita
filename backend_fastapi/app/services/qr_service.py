import qrcode
from io import BytesIO
import logging

logger = logging.getLogger(__name__)


def generate_qr_code(url: str) -> BytesIO:
    """
    Generate a QR code image for the given URL.
    Returns a BytesIO object containing the PNG image.
    """
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)

    img = qr.make_image(fill_color="black", back_color="white")

    buffer = BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)

    return buffer
