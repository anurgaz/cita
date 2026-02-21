import re
from fastapi import APIRouter, Depends, HTTPException, status, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.db.session import get_db
from app.models.auth import User, Business
from app.models.catalog import Master, Service, Category, Schedule, master_services
from app.schemas.auth import LoginRequest, LoginResponse, AdminUser, RegisterResponse # Explicit or use 'as schemas'
from app.schemas import auth as schemas
from app.core.security import verify_password, create_access_token, get_password_hash
from app.core.config import settings

router = APIRouter()

@router.post("/login", response_model=LoginResponse)
async def login(login_data: LoginRequest, db: AsyncSession = Depends(get_db)):
    # Authenticate user
    # Use selectinload to fetch related business for slug
    query = select(User).options(selectinload(User.business)).where(User.email == login_data.email)
    result = await db.execute(query)
    user = result.scalars().first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(subject=user.id)
    
    return LoginResponse(
        token=access_token,
        admin=AdminUser(
            id=user.id,
            email=user.email,
            name=user.full_name or "",
            business_id=user.business_id,
            business_slug=user.business.slug if user.business else None
        )
    )

@router.post("/telegram")
async def telegram_auth(data: dict = Body(...), db: AsyncSession = Depends(get_db)):
    """
    Authenticate via Telegram WebApp initData.
    Validates HMAC-SHA256 signature, finds or creates user, returns JWT.
    """
    import hashlib
    import hmac
    import json
    from urllib.parse import parse_qs, unquote
    from datetime import datetime, timedelta

    init_data = data.get("initData", "")
    start_param = data.get("startParam")  # business slug from deep link

    if not init_data:
        raise HTTPException(status_code=400, detail="initData is required")

    # 1. Parse initData and validate HMAC signature
    # https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    parsed = parse_qs(init_data)
    received_hash = parsed.get("hash", [None])[0]
    if not received_hash:
        raise HTTPException(status_code=401, detail="Missing hash in initData")

    # Build data_check_string: sort all key=value pairs except hash
    data_pairs = []
    for chunk in init_data.split("&"):
        if chunk.startswith("hash="):
            continue
        data_pairs.append(chunk)
    data_pairs.sort()
    data_check_string = "\n".join(data_pairs)

    # Compute secret key and HMAC
    secret_key = hmac.new(
        b"WebAppData", settings.TELEGRAM_BOT_TOKEN.encode(), hashlib.sha256
    ).digest()
    computed_hash = hmac.new(
        secret_key, data_check_string.encode(), hashlib.sha256
    ).hexdigest()

    if computed_hash != received_hash:
        raise HTTPException(status_code=401, detail="Invalid initData signature")

    # 2. Check auth_date freshness (allow 5 minutes)
    auth_date_str = parsed.get("auth_date", [None])[0]
    if auth_date_str:
        auth_time = datetime.utcfromtimestamp(int(auth_date_str))
        if datetime.utcnow() - auth_time > timedelta(minutes=5):
            raise HTTPException(status_code=401, detail="initData expired")

    # 3. Extract user info from initData
    user_json = parsed.get("user", [None])[0]
    if not user_json:
        raise HTTPException(status_code=400, detail="No user data in initData")

    tg_user = json.loads(unquote(user_json))
    telegram_id = str(tg_user.get("id"))
    first_name = tg_user.get("first_name", "")
    username = tg_user.get("username", "")

    # 4. Find existing user by telegram_id
    stmt = select(User).options(selectinload(User.business)).where(
        User.telegram_id == telegram_id
    )
    result = await db.execute(stmt)
    user = result.scalars().first()

    business_slug = None

    if user:
        # Existing user — determine role and business
        if user.business:
            business_slug = user.business.slug
    else:
        # New user — create as CUSTOMER
        # If start_param provided, link to that business
        linked_business_id = None
        if start_param:
            biz_stmt = select(Business).where(Business.slug == start_param)
            biz_result = await db.execute(biz_stmt)
            biz = biz_result.scalars().first()
            if biz:
                linked_business_id = biz.id
                business_slug = biz.slug

        # Generate a unique placeholder email (Telegram users don't have email)
        placeholder_email = f"tg_{telegram_id}@telegram.mini.app"

        user = User(
            email=placeholder_email,
            password_hash="",  # No password for Telegram-only users
            full_name=first_name,
            telegram_id=telegram_id,
            role="CUSTOMER",
            business_id=linked_business_id,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    # 5. Generate JWT
    access_token = create_access_token(subject=user.id)

    return {
        "token": access_token,
        "role": user.role.lower(),
        "businessSlug": business_slug or start_param,
        "user": {
            "id": user.id,
            "name": user.full_name,
            "telegramId": telegram_id,
        },
    }

@router.post("/register", response_model=RegisterResponse)
async def register(
    user_in: schemas.RegisterRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Register new user and business.
    """
    try:
        # Verify reCAPTCHA
        if user_in.recaptcha_token:
             from app.services.recaptcha import recaptcha_service
             await recaptcha_service.verify(user_in.recaptcha_token)

        # 1. Check if user exists
        stmt = select(User).where(User.email == user_in.email)
        result = await db.execute(stmt)
        if result.scalars().first():
            raise HTTPException(
                status_code=400,
                detail="User with this email already exists"
            )
        
        # 2. Build and deduplicate slug
        # Normalize phone to exactly 10 digits (remove +7, 7, 8 prefix)
        def normalize_phone_for_slug(phone: str) -> str:
            digits = re.sub(r"\D", "", phone)  # Remove all non-digits
            if len(digits) == 11 and digits[0] in '78':
                digits = digits[1:]  # Remove country code (7 or 8)
            elif len(digits) > 11:
                digits = digits[-10:]  # Take last 10 digits
            return digits

        base_slug = (user_in.business_slug or "").strip().lower()
        if not base_slug:
            base_slug = normalize_phone_for_slug(user_in.phone)
        base_slug = re.sub(r"[^a-z0-9-]+", "-", base_slug).strip("-")
        if not base_slug:
            base_slug = "business"

        slug = base_slug
        suffix = 2
        while True:
            slug_result = await db.execute(select(Business.id).where(Business.slug == slug))
            if not slug_result.scalar_one_or_none():
                break
            slug = f"{base_slug}-{suffix}"
            suffix += 1

        # 3. Create Business
        business = Business(
            slug=slug,
            name=user_in.business_name,
            phone=user_in.phone,
            email=user_in.email,
            address=user_in.address.strip(),
        )
        db.add(business)
        await db.flush()

        # 3.5 Create default schedules for the business (7 days)
        # Python weekday: 0=Monday, 6=Sunday
        for day in range(7):
            # Default: Mon-Fri 09:00-18:00, Sat-Sun off
            is_active = day < 5  # 0-4 (Mon-Fri) active, 5-6 (Sat-Sun) inactive
            schedule = Schedule(
                business_id=business.id,
                master_id=None,  # Business-level schedule
                day_of_week=day,
                start_time="09:00",
                end_time="18:00",
                break_start_time="13:00",
                break_end_time="14:00",
                is_active=is_active
            )
            db.add(schedule)
        await db.flush()

        # 4. Create User
        full_name = f"{user_in.first_name} {user_in.last_name or ''}".strip()
        user = User(
            email=user_in.email,
            password_hash=get_password_hash(user_in.password),
            full_name=full_name,
            business_id=business.id,
            role="ADMIN",
        )
        db.add(user)
        await db.flush()

        # 5. Create categories FIRST (before services)
        category_by_name: dict[str, Category] = {}
        for category_in in user_in.categories:
            clean_name = category_in.name.strip()
            if not clean_name:
                continue
            if clean_name in category_by_name:
                continue
            category = Category(name=clean_name, business_id=business.id)
            db.add(category)
            category_by_name[clean_name] = category

        await db.flush()  # Categories get real IDs here

        # Refresh categories to load their IDs in async context
        for category in category_by_name.values():
            await db.refresh(category)

        # 6. Create masters
        master_by_name: dict[str, Master] = {}
        service_by_name: dict[str, Service] = {}

        for master_in in user_in.masters:
            clean_name = master_in.name.strip()
            if not clean_name:
                continue
            if clean_name in master_by_name:
                continue
            master = Master(name=clean_name, business_id=business.id)
            db.add(master)
            master_by_name[clean_name] = master

        await db.flush()

        # Refresh masters to load their IDs in async context
        for master in master_by_name.values():
            await db.refresh(master)

        # 7. Create services with category linking
        for service_in in user_in.services:
            clean_name = service_in.name.strip()
            if not clean_name:
                continue
            if clean_name in service_by_name:
                continue

            # Look up category by name
            category_id = None
            if service_in.category:
                category = category_by_name.get(service_in.category.strip())
                if category:
                    category_id = category.id

            service = Service(
                name=clean_name,
                description=(service_in.description or "").strip() or None,
                duration=max(1, int(service_in.duration or 30)),
                price=float(service_in.price or 0),
                business_id=business.id,
                category_id=category_id,  # Link to category
            )
            db.add(service)
            service_by_name[clean_name] = service

        await db.flush()

        # Refresh services to load their IDs in async context
        for service in service_by_name.values():
            await db.refresh(service)

        # 8. Create master-service associations directly (avoid ORM relationship lazy loading)
        associations = set()  # (master_id, service_id) pairs

        for service_in in user_in.services:
            service = service_by_name.get(service_in.name.strip())
            if not service:
                continue
            executors = [name.strip() for name in service_in.executors if name and name.strip()]
            for executor_name in executors:
                master = master_by_name.get(executor_name)
                if master:
                    associations.add((master.id, service.id))

        for master_in in user_in.masters:
            master = master_by_name.get(master_in.name.strip())
            if not master:
                continue
            specialties = [name.strip() for name in master_in.specialties if name and name.strip()]
            for specialty_name in specialties:
                service = service_by_name.get(specialty_name)
                if service:
                    associations.add((master.id, service.id))

        # Insert all associations directly into the table
        if associations:
            await db.execute(
                master_services.insert(),
                [{"master_id": m_id, "service_id": s_id} for m_id, s_id in associations]
            )

        await db.commit()
        await db.refresh(user)

        access_token = create_access_token(subject=user.id)
        
        return RegisterResponse(
            token=access_token,
            admin=AdminUser(
                id=user.id,
                email=user.email,
                name=user.full_name,
                business_id=user.business_id,
                business_slug=slug
            ),
            business={
                "id": business.id,
                "slug": business.slug,
                "name": business.name
            },
            bookingUrl=f"https://{settings.DOMAIN}/{slug}"
        )
    except HTTPException:
        await db.rollback()
        raise
    except Exception as e:
        import traceback
        print(f"Registration Error: {e}")
        traceback.print_exc()
        await db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Registration failed: {str(e)}"
        )

@router.post("/reset-password")
async def reset_password(data: dict = Body(...), db: AsyncSession = Depends(get_db)):
    """
    Reset password and send new one via Telegram.
    """
    import secrets
    import string

    phone = data.get("phone", "")
    if not phone:
        return {"message": "If this phone is registered, you will receive a new password via Telegram."}

    # Normalize phone to slug format
    digits = re.sub(r"\D", "", phone)
    if len(digits) == 11 and digits[0] in '78':
        digits = digits[1:]
    elif len(digits) > 11:
        digits = digits[-10:]

    # Find business by slug (phone number)
    stmt = select(Business).where(Business.slug == digits)
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        # For security, don't reveal if phone exists
        return {"message": "If this phone is registered, you will receive a new password via Telegram."}

    # Check if business has Telegram connected
    if not business.telegram_chat_id:
        return {"message": "Telegram не подключен. Подключите Telegram в личном кабинете или обратитесь в поддержку."}

    # Find user for this business
    user_stmt = select(User).where(User.business_id == business.id)
    user_result = await db.execute(user_stmt)
    user = user_result.scalars().first()

    if not user:
        return {"message": "If this phone is registered, you will receive a new password via Telegram."}

    # Generate random password (8 chars, alphanumeric, no ambiguous chars)
    chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
    new_password = ''.join(secrets.choice(chars) for _ in range(8))

    # Hash and update password
    user.password_hash = get_password_hash(new_password)
    db.add(user)
    await db.commit()

    # Send via Telegram
    from app.services.telegram_bot import bot_service
    message = (
        f"🔐 *Сброс пароля Cita*\n\n"
        f"Ваш новый пароль: `{new_password}`\n\n"
        f"Бизнес: {business.name}\n\n"
        f"Рекомендуем сменить пароль после входа в систему."
    )
    await bot_service.send_message(business.telegram_chat_id, message)

    return {"message": "Новый пароль отправлен в Telegram."}
