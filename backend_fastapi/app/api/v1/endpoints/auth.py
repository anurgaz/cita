from fastapi import APIRouter, Depends, HTTPException, status, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.db.session import get_db
from app.models.auth import User
from app.schemas.auth import LoginRequest, LoginResponse, AdminUser, RegisterResponse # Explicit or use 'as schemas'
from app.schemas import auth as schemas
from app.core.security import verify_password, create_access_token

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
@router.post("/register", response_model=schemas.Token)
async def register(
    user_in: schemas.RegisterRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Register new user and business.
    """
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
    
    # 2. Check if business slug exists (slug from phone digits)
    import re
    slug = re.sub(r'\D', '', data.phone)
    if not slug:
         # Fallback if phone has no digits (unlikely valid phone)
         slug = data.businessName.lower().replace(" ", "-")
    # Ideally should check uniqueness and append suffix
    
    # Start transaction (FastAPI depends yield usually commits only at end, so we do manual flush/add)
    # Actually, SQLAlchemy with async session:
    
    from app.core.security import get_password_hash
    from app.models import Business, User as UserModel
    import uuid

    # Create Business
    business = Business(
        slug=slug, 
        name=data.businessName,
        phone=data.phone,
        email=data.email,
        address=data.address or ""
    )
    db.add(business)
    await db.flush() # To get ID

    # Create User
    user = UserModel(
        email=data.email,
        password_hash=get_password_hash(data.password),
        full_name=data.name,
        phone=data.phone,
        business_id=business.id,
        role="admin"
    )
    db.add(user)
    await db.flush()

    # Pre-populate services and masters if provided? 
    # For now, MVP assumes empty or minimal. 
    # Frontend handles onboarding steps usually via separate calls?
    # No, existing frontend sends `services` and `masters` in register payload!
    
    from app.models import Service, Master

    if data.services:
        for srv in data.services:
            new_service = Service(
                business_id=business.id,
                name=srv.get("name"),
                duration=srv.get("duration", 60),
                price=srv.get("price", 0),
                description=srv.get("description")
            )
            db.add(new_service)
    
    if data.masters:
        for mst in data.masters:
            new_master = Master(
                business_id=business.id,
                name=mst.get("name")
            )
            # Masters might need services link, but IDs are not generated yet.
            # Simplified for MVP: Create masters without service links first.
            db.add(new_master)
            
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
        bookingUrl=f"https://cita.kz/{slug}" # Mock URL
    )

@router.post("/reset-password")
async def reset_password(data: dict = Body(...), db: AsyncSession = Depends(get_db)):
    # Mock implementation
    return {"message": "If this phone is registered, you will receive code."}
