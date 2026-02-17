from typing import List, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete, or_
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from datetime import datetime, timedelta
import jwt

from app.db.session import get_db
from app.models.auth import User, Business
from app.models.booking import Booking
from app.models.catalog import Service, Master, Schedule, Category
from app.core.config import settings
from app.core.security import verify_password
from scripts.seed_demo_data import DemoDataSeeder

router = APIRouter()

# Rate limiting будет добавлен позже
# from app.main import limiter


# ===============================
# SCHEMAS
# ===============================

class SuperAdminLoginRequest(BaseModel):
    email: str
    password: str


class SuperAdminLoginResponse(BaseModel):
    token: str
    admin: dict


class UpdateBusinessRequest(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None


class UpdateBookingRequest(BaseModel):
    status: str


# ===============================
# AUTH DEPENDENCY
# ===============================

async def get_current_superadmin(
    authorization: str = Query(None, alias="Authorization")
):
    """Verify superadmin JWT token."""
    # Get token from query param or we could use Header dependency
    # For simplicity, we'll check the settings
    if not authorization:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        # Remove "Bearer " prefix if present
        token = authorization.replace("Bearer ", "")

        secret = getattr(settings, 'SUPERADMIN_JWT_SECRET', None)
        if not secret:
            raise HTTPException(status_code=500, detail="Server configuration error")

        payload = jwt.decode(token, secret, algorithms=["HS256"])
        if not payload.get("isSuperAdmin"):
            raise HTTPException(status_code=403, detail="Not a superadmin")

        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# Use Header-based auth instead for production
from fastapi import Header

async def verify_superadmin(authorization: str = Header(None)):
    """Verify superadmin JWT token from Authorization header."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        token = authorization.replace("Bearer ", "")

        secret = getattr(settings, 'SUPERADMIN_JWT_SECRET', None)
        if not secret:
            raise HTTPException(status_code=500, detail="Server configuration error")

        payload = jwt.decode(token, secret, algorithms=["HS256"])
        if not payload.get("isSuperAdmin"):
            raise HTTPException(status_code=403, detail="Not a superadmin")

        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ===============================
# AUTH
# ===============================

@router.post("/login", response_model=SuperAdminLoginResponse)
# @limiter.limit("3/minute")  # Max 3 superadmin login attempts per minute (TODO: enable when limiter is configured)
async def superadmin_login(request: Request, data: SuperAdminLoginRequest):
    """Superadmin login with bcrypt password verification (or plain text for dev/test)."""
    superadmin_email = getattr(settings, 'SUPERADMIN_EMAIL', None)
    superadmin_password_hash = getattr(settings, 'SUPERADMIN_PASSWORD_HASH', None)
    superadmin_password_plain = getattr(settings, 'SUPERADMIN_PASSWORD', None)

    if not superadmin_email:
        raise HTTPException(status_code=500, detail="Server configuration error")

    # Check email first
    if data.email != superadmin_email:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # Verify password - support both bcrypt hash (production) and plain text (dev/test)
    if superadmin_password_hash:
        # Production mode - use bcrypt hash
        if not verify_password(data.password, superadmin_password_hash):
            raise HTTPException(status_code=401, detail="Invalid credentials")
    elif superadmin_password_plain:
        # Dev/test mode - plain text comparison
        if data.password != superadmin_password_plain:
            raise HTTPException(status_code=401, detail="Invalid credentials")
    else:
        raise HTTPException(status_code=500, detail="SuperAdmin password not configured")

    secret = getattr(settings, 'SUPERADMIN_JWT_SECRET', None)
    if not secret:
        raise HTTPException(status_code=500, detail="Server configuration error")

    token = jwt.encode(
        {
            "isSuperAdmin": True,
            "exp": datetime.utcnow() + timedelta(hours=24)
        },
        secret,
        algorithm="HS256"
    )

    return SuperAdminLoginResponse(
        token=token,
        admin={"email": superadmin_email, "role": "superadmin"}
    )


# ===============================
# BUSINESSES
# ===============================

@router.get("/businesses")
async def list_businesses(
    page: int = 1,
    limit: int = 20,
    search: str = "",
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """List all businesses with pagination."""
    offset = (page - 1) * limit

    # Build query
    stmt = select(Business)

    if search:
        stmt = stmt.where(
            or_(
                Business.name.ilike(f"%{search}%"),
                Business.phone.ilike(f"%{search}%"),
                Business.email.ilike(f"%{search}%"),
                Business.slug.ilike(f"%{search}%")
            )
        )

    stmt = stmt.order_by(Business.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(stmt)
    businesses = list(result.scalars().all())

    # Count total
    count_stmt = select(func.count(Business.id))
    if search:
        count_stmt = count_stmt.where(
            or_(
                Business.name.ilike(f"%{search}%"),
                Business.phone.ilike(f"%{search}%"),
                Business.email.ilike(f"%{search}%"),
                Business.slug.ilike(f"%{search}%")
            )
        )
    count_result = await db.execute(count_stmt)
    total = count_result.scalar() or 0

    return {
        "businesses": [
            {
                "id": b.id,
                "name": b.name,
                "slug": b.slug,
                "phone": b.phone,
                "email": b.email,
                "address": b.address,
                "created_at": b.created_at
            }
            for b in businesses
        ],
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "totalPages": (total + limit - 1) // limit
        }
    }


@router.get("/businesses/{id}")
async def get_business(
    id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Get a single business with all details."""
    stmt = select(Business).options(
        selectinload(Business.services),
        selectinload(Business.masters),
        selectinload(Business.categories)
    ).where(Business.id == id)

    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    # Get user count
    user_stmt = select(func.count(User.id)).where(User.business_id == id)
    user_result = await db.execute(user_stmt)
    user_count = user_result.scalar() or 0

    # Get booking count
    booking_stmt = select(func.count(Booking.id)).where(Booking.business_id == id)
    booking_result = await db.execute(booking_stmt)
    booking_count = booking_result.scalar() or 0

    return {
        "id": business.id,
        "name": business.name,
        "slug": business.slug,
        "phone": business.phone,
        "email": business.email,
        "address": business.address,
        "description": business.description,
        "created_at": business.created_at,
        "services": [{"id": s.id, "name": s.name, "price": s.price} for s in business.services],
        "masters": [{"id": m.id, "name": m.name} for m in business.masters],
        "_count": {
            "users": user_count,
            "bookings": booking_count,
            "services": len(business.services),
            "masters": len(business.masters)
        }
    }


@router.put("/businesses/{id}")
async def update_business(
    id: str,
    data: UpdateBusinessRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Update a business."""
    stmt = select(Business).where(Business.id == id)
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(business, field, value)

    db.add(business)
    await db.commit()
    await db.refresh(business)

    return {
        "id": business.id,
        "name": business.name,
        "slug": business.slug,
        "phone": business.phone,
        "email": business.email,
        "address": business.address
    }


@router.delete("/businesses/{id}")
async def delete_business(
    id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Delete a business and all related data."""
    # Delete in order due to foreign keys
    await db.execute(delete(Booking).where(Booking.business_id == id))
    await db.execute(delete(Schedule).where(Schedule.business_id == id))
    await db.execute(delete(Master).where(Master.business_id == id))
    await db.execute(delete(Service).where(Service.business_id == id))
    await db.execute(delete(Category).where(Category.business_id == id))
    await db.execute(delete(User).where(User.business_id == id))
    await db.execute(delete(Business).where(Business.id == id))

    await db.commit()

    return {"message": "Business deleted"}


# ===============================
# BOOKINGS
# ===============================

@router.get("/bookings")
async def list_bookings(
    page: int = 1,
    limit: int = 20,
    status: Optional[str] = None,
    business_id: Optional[str] = None,
    search: str = "",
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """List all bookings with pagination."""
    offset = (page - 1) * limit

    stmt = select(Booking).options(
        selectinload(Booking.business),
        selectinload(Booking.service),
        selectinload(Booking.master)
    )

    if status:
        stmt = stmt.where(Booking.status == status)

    if business_id:
        stmt = stmt.where(Booking.business_id == business_id)

    if search:
        stmt = stmt.where(
            or_(
                Booking.first_name.ilike(f"%{search}%"),
                Booking.phone.ilike(f"%{search}%")
            )
        )

    stmt = stmt.order_by(Booking.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(stmt)
    bookings = list(result.scalars().all())

    # Count total
    count_stmt = select(func.count(Booking.id))
    if status:
        count_stmt = count_stmt.where(Booking.status == status)
    if business_id:
        count_stmt = count_stmt.where(Booking.business_id == business_id)
    if search:
        count_stmt = count_stmt.where(
            or_(
                Booking.first_name.ilike(f"%{search}%"),
                Booking.phone.ilike(f"%{search}%")
            )
        )
    count_result = await db.execute(count_stmt)
    total = count_result.scalar() or 0

    return {
        "bookings": [
            {
                "id": b.id,
                "first_name": b.first_name,
                "phone": b.phone,
                "status": b.status,
                "start_at": b.start_at,
                "business": {"id": b.business.id, "name": b.business.name} if b.business else None,
                "service": {"id": b.service.id, "name": b.service.name} if b.service else None,
                "master": {"id": b.master.id, "name": b.master.name} if b.master else None
            }
            for b in bookings
        ],
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "totalPages": (total + limit - 1) // limit
        }
    }


@router.get("/bookings/{id}")
async def get_booking(
    id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Get a single booking."""
    stmt = select(Booking).options(
        selectinload(Booking.business),
        selectinload(Booking.service),
        selectinload(Booking.master)
    ).where(Booking.id == id)

    result = await db.execute(stmt)
    booking = result.scalars().first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    return {
        "id": booking.id,
        "first_name": booking.first_name,
        "phone": booking.phone,
        "status": booking.status,
        "start_at": booking.start_at,
        "end_at": booking.end_at,
        "notes": booking.notes,
        "business": {
            "id": booking.business.id,
            "name": booking.business.name,
            "slug": booking.business.slug
        } if booking.business else None,
        "service": {
            "id": booking.service.id,
            "name": booking.service.name,
            "price": booking.service.price
        } if booking.service else None,
        "master": {
            "id": booking.master.id,
            "name": booking.master.name
        } if booking.master else None
    }


@router.patch("/bookings/{id}")
async def update_booking_status(
    id: str,
    data: UpdateBookingRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Update booking status."""
    stmt = select(Booking).where(Booking.id == id)
    result = await db.execute(stmt)
    booking = result.scalars().first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    booking.status = data.status
    db.add(booking)
    await db.commit()

    return {"id": booking.id, "status": booking.status}


@router.delete("/bookings/{id}")
async def delete_booking(
    id: str,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Delete a booking."""
    await db.execute(delete(Booking).where(Booking.id == id))
    await db.commit()

    return {"message": "Booking deleted"}


# ===============================
# STATS
# ===============================

@router.get("/stats")
async def get_stats(
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Get platform statistics."""
    # Get counts
    business_count = await db.execute(select(func.count(Business.id)))
    booking_count = await db.execute(select(func.count(Booking.id)))
    service_count = await db.execute(select(func.count(Service.id)))
    master_count = await db.execute(select(func.count(Master.id)))
    pending_count = await db.execute(
        select(func.count(Booking.id)).where(Booking.status == "pending")
    )

    # Today's bookings
    today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    today_count = await db.execute(
        select(func.count(Booking.id)).where(
            Booking.start_at >= today_start,
            Booking.start_at < today_end
        )
    )

    return {
        "totalBusinesses": business_count.scalar() or 0,
        "totalBookings": booking_count.scalar() or 0,
        "totalServices": service_count.scalar() or 0,
        "totalMasters": master_count.scalar() or 0,
        "pendingBookings": pending_count.scalar() or 0,
        "todayBookings": today_count.scalar() or 0
    }


# ===============================
# SEED DEMO DATA
# ===============================

class SeedDemoRequest(BaseModel):
    business_slug: str = "7017017001"


class SeedDemoResponse(BaseModel):
    status: str
    message: str
    business_slug: str
    stats: dict


@router.post("/seed-demo", response_model=SeedDemoResponse)
# @limiter.limit("1/hour")  # Only 1 seed per hour to prevent abuse (TODO: enable when limiter is configured)
async def seed_demo_data(
    request: Request,
    data: SeedDemoRequest,
    db: AsyncSession = Depends(get_db),
    _payload: dict = Depends(verify_superadmin)
):
    """
    Seed demo data for a business (SuperAdmin only)

    Creates:
    - 2 categories (Стрижки, Окрашивание)
    - 8 services (prices from 10,400₸ to 36,400₸)
    - 3 masters (Анна, Мария, Дмитрий)
    - Master-service associations
    - Personal schedules

    ⚠️ Idempotent: Safe to run multiple times
    ⚠️ Rate limit: 1 request per hour
    """
    try:
        seeder = DemoDataSeeder(db, business_slug=data.business_slug)
        result = await seeder.run()
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Seeding failed: {str(e)}")

# ===============================
# PASSWORD RESET
# ===============================

class ResetPasswordRequest(BaseModel):
    business_id: str
    new_password: str


@router.post("/businesses/{business_id}/reset-password")
async def reset_business_password(
    business_id: str,
    data: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
) -> Any:
    """Reset password for a business owner (provider)."""
    from app.core.security import get_password_hash

    # Find user for this business
    stmt = select(User).where(User.business_id == business_id)
    result = await db.execute(stmt)
    user = result.scalars().first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found for this business")

    user.password_hash = get_password_hash(data.new_password)
    db.add(user)
    await db.commit()

    return {
        "message": "Password updated successfully",
        "email": user.email,
        "business_id": business_id
    }


class FixScheduleRequest(BaseModel):
    business_slug: str
    working_days: List[int]  # List of working dayOfWeek numbers (0=Mon, 6=Sun)

class AddMasterRequest(BaseModel):
    business_slug: str
    master_name: str
    service_ids: List[str] = []  # Optional list of service IDs

@router.post("/add-master")
async def add_master_to_business(
    data: AddMasterRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
):
    """
    Add a master to any business by slug. Useful for fixing businesses without masters.
    """
    # Get business
    stmt = select(Business).where(Business.slug == data.business_slug)
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    # Create master
    from app.models.catalog import Master, Service
    master = Master(
        name=data.master_name,
        business_id=business.id
    )

    # Link services if provided
    if data.service_ids:
        stmt_services = select(Service).where(
            Service.id.in_(data.service_ids),
            Service.business_id == business.id
        )
        services_result = await db.execute(stmt_services)
        services = services_result.scalars().all()
        master.services = list(services)

    db.add(master)
    await db.commit()
    await db.refresh(master)

    return {
        "master_id": master.id,
        "name": master.name,
        "business": business.name,
        "slug": business.slug,
        "linked_services": len(data.service_ids)
    }

@router.post("/fix-schedule")
async def fix_schedule(
    data: FixScheduleRequest,
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(verify_superadmin)
):
    """
    Fix schedule for a business by setting specific days as working.
    All other days will be set to non-working.
    """
    # Get business
    stmt = select(Business).where(Business.slug == data.business_slug)
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    # Get all schedules
    stmt = select(Schedule).where(
        Schedule.business_id == business.id,
        Schedule.master_id.is_(None)
    )
    result = await db.execute(stmt)
    schedules = result.scalars().all()

    # Update schedules
    for schedule in schedules:
        schedule.is_active = schedule.day_of_week in data.working_days

    await db.commit()

    # Return updated schedules
    days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    return {
        "business": business.name,
        "slug": business.slug,
        "updated_schedule": [
            {
                "day": days[s.day_of_week],
                "dayOfWeek": s.day_of_week,
                "isActive": s.is_active,
                "startTime": s.start_time,
                "endTime": s.end_time
            }
            for s in sorted(schedules, key=lambda x: x.day_of_week)
        ]
    }
