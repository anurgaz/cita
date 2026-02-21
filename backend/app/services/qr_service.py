import qrcode
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import logging

logger = logging.getLogger(__name__)

# Path to the font file
FONT_PATH = Path(__file__).parent.parent / "assets" / "Bounded-Regular.otf"


def generate_qr_code_with_text(url: str, business_name: str, slug: str) -> BytesIO:
    """
    Generate a QR code image with text below it.
    Text: "Возьмите ситу у {business_name}"
           f"{settings.DOMAIN}/{slug}"
    Returns a BytesIO object containing the PNG image.
    """
    # Generate QR code
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_L,
        box_size=10,
        border=2,
    )
    qr.add_data(url)
    qr.make(fit=True)

    qr_img = qr.make_image(fill_color="black", back_color="white").convert('RGB')
    qr_width, qr_height = qr_img.size

    # Load font
    try:
        font_large = ImageFont.truetype(str(FONT_PATH), 32)
        font_small = ImageFont.truetype(str(FONT_PATH), 28)
    except Exception as e:
        logger.warning(f"Failed to load Bounded font: {e}, using default")
        font_large = ImageFont.load_default()
        font_small = ImageFont.load_default()

    from app.core.config import settings
    # Text to add
    line1 = f"Возьмите ситу у {business_name}"
    line2 = f"{settings.DOMAIN}/{slug}"

    # Calculate text size
    dummy_img = Image.new('RGB', (1, 1))
    dummy_draw = ImageDraw.Draw(dummy_img)

    bbox1 = dummy_draw.textbbox((0, 0), line1, font=font_large)
    bbox2 = dummy_draw.textbbox((0, 0), line2, font=font_small)

    text1_width = bbox1[2] - bbox1[0]
    text1_height = bbox1[3] - bbox1[1]
    text2_width = bbox2[2] - bbox2[0]
    text2_height = bbox2[3] - bbox2[1]

    # Calculate final image size
    padding = 30
    text_spacing = 10
    total_text_height = text1_height + text_spacing + text2_height + padding * 2

    final_width = max(qr_width, text1_width, text2_width) + padding * 2
    final_height = qr_height + total_text_height

    # Create final image
    final_img = Image.new('RGB', (final_width, final_height), 'white')

    # Paste QR code centered
    qr_x = (final_width - qr_width) // 2
    final_img.paste(qr_img, (qr_x, 0))

    # Draw text
    draw = ImageDraw.Draw(final_img)

    # Line 1 - centered
    text1_x = (final_width - text1_width) // 2
    text1_y = qr_height + padding
    draw.text((text1_x, text1_y), line1, font=font_large, fill='black')

    # Line 2 - centered
    text2_x = (final_width - text2_width) // 2
    text2_y = text1_y + text1_height + text_spacing
    draw.text((text2_x, text2_y), line2, font=font_small, fill='#666666')

    # Save to buffer
    buffer = BytesIO()
    final_img.save(buffer, format='PNG', quality=95)
    buffer.seek(0)

    return buffer


# Keep old function for backwards compatibility
def generate_qr_code(url: str) -> BytesIO:
    """
    Generate a simple QR code image without text.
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
