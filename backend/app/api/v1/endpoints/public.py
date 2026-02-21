from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import List, Optional, Any
from datetime import date, datetime, timedelta

from app.db.session import get_db
from app.models import Business, Service, Master, Client, Booking, Schedule
from app.models.notification import Subscription, SubscriptionContextType
from app.schemas import public as schemas
from app.services.availability import AvailabilityService

router = APIRouter()

@router.get("/my-bookings")
async def get_my_bookings(
    telegram_id: str = Query(..., description="Telegram chat ID"),
    db: AsyncSession = Depends(get_db)
) -> Any:
    """
    Get all bookings for a client identified by their Telegram peer ID.
    Looks up phone numbers via subscriptions table, then finds all bookings.
    """
    from sqlalchemy import desc

    # 1. Find all phone numbers linked to this telegram_id
    sub_stmt = select(Subscription.context_ref).where(
        Subscription.telegram_chat_id == telegram_id,
        Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
        Subscription.is_active == True,
    )
    sub_result = await db.execute(sub_stmt)
    phones = [row[0] for row in sub_result.all()]

    if not phones:
        return []

    # 2. Find all bookings with these phone numbers
    booking_stmt = (
        select(Booking)
        .options(
            selectinload(Booking.service),
            selectinload(Booking.master),
            selectinload(Booking.business),
        )
        .where(Booking.phone.in_(phones))
        .order_by(desc(Booking.start_at))
    )
    result = await db.execute(booking_stmt)
    bookings = result.scalars().all()

    return [
        {
            "id": b.id,
            "firstName": b.first_name,
            "phone": b.phone,
            "startAt": b.start_at.isoformat() if b.start_at else None,
            "endAt": b.end_at.isoformat() if b.end_at else None,
            "status": b.status.value if b.status else "pending",
            "priceSnapshot": b.price_snapshot,
            "service": {
                "id": b.service.id,
                "name": b.service.name,
                "duration": b.service.duration,
                "price": b.service.price,
            } if b.service else None,
            "master": {
                "id": b.master.id,
                "name": b.master.name,
            } if b.master else None,
            "business": {
                "name": b.business.name,
                "slug": b.business.slug,
                "address": b.business.address,
            } if b.business else None,
        }
        for b in bookings
    ]

@router.get("/{slug}", response_model=schemas.BusinessFullResponse)
async def get_business_public(slug: str, db: AsyncSession = Depends(get_db)):
    """
    Get full business info for landing page (slug based).
    Includes Services, Masters, Categories.
    """
    stmt = (
        select(Business)
        .where(Business.slug == slug)
        .options(
            selectinload(Business.services),
            selectinload(Business.masters),
            selectinload(Business.categories)
        )
    )
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    return business

class SlotsResponse(schemas.BaseModel):
    work_start: str
    work_end: str
    busy_intervals: List[List[str]] # [["14:00", "14:30"], ...]

@router.get("/{slug}/slots", response_model=SlotsResponse)
async def get_busy_slots(
    slug: str,
    date: date,
    master_id: Optional[str] = Query(None),  # Optional - if None, uses business schedule
    db: AsyncSession = Depends(get_db)
):
    """
    Get working hours and busy intervals for a master on a specific date.
    If master_id is not provided, returns business-level schedule.
    """
    import logging
    logger = logging.getLogger(__name__)

    try:
        # 1. Fetch Business to check existence
        stmt = select(Business.id).where(Business.slug == slug)
        result_b = await db.execute(stmt)
        business_id = result_b.scalars().first()

        if not business_id:
            raise HTTPException(status_code=404, detail="Business not found")

        logger.info(f"[Slots] business_id={business_id}, master_id={master_id}, date={date}")

        # 2. Get Schedule & Busy Intervals
        if master_id:
            # Specific Master
            schedule = await AvailabilityService.get_day_schedule(db, business_id, master_id, date)
            if not schedule or not schedule.is_active:
                # Master not working
                return SlotsResponse(work_start="00:00", work_end="00:00", busy_intervals=[])

            # Get busy intervals
            busy = await AvailabilityService.get_busy_intervals(db, business_id, master_id, date)
            
            # Format
            busy_list = [[s, e] for s, e in busy]
            
            return SlotsResponse(
                work_start=schedule.start_time,
                work_end=schedule.end_time,
                busy_intervals=busy_list
            )
        else:
            # Any Master (Aggregate)
            # Find times where NO master is available
            work_start, work_end, busy = await AvailabilityService.get_aggregated_busy_intervals(
                db, business_id, date
            )
            
            busy_list = [[s, e] for s, e in busy]
            
            return SlotsResponse(
                work_start=work_start,
                work_end=work_end,
                busy_intervals=busy_list
            )
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        logger.error(f"[Slots] Error: {e}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Slots error: {str(e)}")

@router.post("/{slug}/booking", response_model=schemas.BookingResponse)
async def create_booking(
    slug: str, 
    booking_in: schemas.BookingCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new booking. 
    1. Validate Business
    2. Validate Master & Service
    3. Check Availability (Race condition possible - simplified for MVP)
    4. Create/Get Client
    5. Create Booking
    """
    # 0. Verify reCAPTCHA
    if booking_in.recaptcha_token:
         from app.services.recaptcha import recaptcha_service
         await recaptcha_service.verify(booking_in.recaptcha_token)
    
    # 1. Get Business
    stmt = select(Business).where(Business.slug == slug)
    result = await db.execute(stmt)
    business = result.scalars().first()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    # 2. Validate Service Price/Duration
    service = await db.get(Service, booking_in.service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")

    # 2.5 Resolve master_id - if None ("any master"), pick first available master for this service
    master_id = booking_in.master_id
    if not master_id:
        from app.models.catalog import Master, master_services
        # Find first master who can do this service
        stmt_master = select(Master).join(
            master_services,
            Master.id == master_services.c.master_id
        ).where(
            master_services.c.service_id == service.id,
            Master.business_id == business.id
        ).limit(1)
        result_m = await db.execute(stmt_master)
        master = result_m.scalars().first()

        if not master:
            # No master linked to service - try any master from business
            stmt_any = select(Master).where(Master.business_id == business.id).limit(1)
            result_any = await db.execute(stmt_any)
            master = result_any.scalars().first()

        if not master:
            raise HTTPException(status_code=400, detail="No masters available")

        master_id = master.id

    # 3. Handle Client (Check if exists by phone, else create)
    # Using 'future' style select for async
    stmt_client = select(Client).where(
        Client.phone == booking_in.phone, 
        Client.business_id == business.id
    )
    result_c = await db.execute(stmt_client)
    client = result_c.scalars().first()

    if not client:
        client = Client(
            phone=booking_in.phone,
            first_name=booking_in.first_name,
            notes=booking_in.notes, # Initial notes
            business_id=business.id
        )
        db.add(client)
        await db.flush() # Get ID
    else:
        # Optionally update name/notes? Let's just update notes if provided
        if booking_in.notes:
             client.notes = (client.notes or "") + "\n" + booking_in.notes
        # If name changed? 
        if booking_in.first_name:
             client.first_name = booking_in.first_name

    # 4. Calculate End Time
    start_dt = datetime.combine(booking_in.date, datetime.strptime(booking_in.time, "%H:%M").time())
    end_dt = start_dt + timedelta(minutes=service.duration)

    # 5. TODO: Check overlap again to be safe? 
    # Skipping for speed, assume frontend checked slots via GET /slots

    # Normalize phone for telegram link
    normalized_phone = booking_in.phone.replace("+", "").replace(" ", "").replace("-", "")
    if len(normalized_phone) == 10:
        normalized_phone = "7" + normalized_phone

    # 6. Create Booking
    new_booking = Booking(
        business_id=business.id,
        service_id=service.id,
        master_id=master_id,  # Resolved master (specific or first available)
        client_id=client.id,
        first_name=booking_in.first_name,
        phone=normalized_phone,
        start_at=start_dt,
        end_at=end_dt,
        status="pending",  # Wait for provider confirmation
        price_snapshot=service.price,
        notes=booking_in.notes
    )

    db.add(new_booking)
    await db.commit()
    await db.refresh(new_booking)

    # Reload relationships for notification
    stmt_reload = select(Booking).options(
        selectinload(Booking.business),
        selectinload(Booking.service),
        selectinload(Booking.master)
    ).where(Booking.id == new_booking.id)
    res_reload = await db.execute(stmt_reload)
    reloaded_booking = res_reload.scalars().first()

    if reloaded_booking:
        from app.services.notification import notification_service
        await notification_service.notify_provider_new_booking(db, reloaded_booking)

    # Build response with telegram URL for client
    telegram_url = f"https://t.me/citakz_bot?start=client_{new_booking.id}"

    return schemas.BookingResponse(
        id=new_booking.id,
        status=new_booking.status.value if hasattr(new_booking.status, 'value') else new_booking.status,
        start_at=new_booking.start_at,
        end_at=new_booking.end_at,
        telegram_url=telegram_url,
        date=new_booking.start_at.strftime("%Y-%m-%d"),
        time=new_booking.start_at.strftime("%H:%M"),
        service=schemas.BookingServiceInfo(
            id=str(reloaded_booking.service.id),
            name=reloaded_booking.service.name,
            duration=reloaded_booking.service.duration,
            price=reloaded_booking.service.price,
        ) if reloaded_booking and reloaded_booking.service else None,
        master=schemas.BookingMasterInfo(
            id=str(reloaded_booking.master.id),
            name=reloaded_booking.master.name,
        ) if reloaded_booking and reloaded_booking.master else None,
        business=schemas.BookingBusinessInfo(
            name=reloaded_booking.business.name,
            address=reloaded_booking.business.address,
            description=reloaded_booking.business.description,
        ) if reloaded_booking and reloaded_booking.business else None,
    )


@router.get("/{slug}/schedule")
async def get_business_schedule(
    slug: str,
    master_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
) -> Any:
    """
    Get business schedule (or master-specific schedule).
    Returns 7 days of schedule data.
    """
    # 1. Get business
    stmt = select(Business.id).where(Business.slug == slug)
    result = await db.execute(stmt)
    business_id = result.scalars().first()

    if not business_id:
        raise HTTPException(status_code=404, detail="Business not found")

    # 2. Query schedule
    if master_id:
        # Try master schedule first
        stmt = select(Schedule).where(
            Schedule.business_id == business_id,
            Schedule.master_id == master_id
        ).order_by(Schedule.day_of_week)
        result = await db.execute(stmt)
        schedules = list(result.scalars().all())

        # If no master schedule, fall back to business schedule
        if not schedules:
            stmt = select(Schedule).where(
                Schedule.business_id == business_id,
                Schedule.master_id.is_(None)
            ).order_by(Schedule.day_of_week)
            result = await db.execute(stmt)
            schedules = list(result.scalars().all())
    else:
        # Business default schedule
        stmt = select(Schedule).where(
            Schedule.business_id == business_id,
            Schedule.master_id.is_(None)
        ).order_by(Schedule.day_of_week)
        result = await db.execute(stmt)
        schedules = list(result.scalars().all())

    # 3. Format response (match Node.js format)
    return [
        {
            "id": s.id,
            "dayOfWeek": s.day_of_week,
            "startTime": s.start_time,
            "endTime": s.end_time,
            "breakStartTime": s.break_start_time,
            "breakEndTime": s.break_end_time,
            "isActive": s.is_active
        }
        for s in schedules
    ]


@router.get("/{slug}/services")
async def get_business_services(
    slug: str,
    db: AsyncSession = Depends(get_db)
) -> Any:
    """
    Get services for a business (public endpoint).
    """
    stmt = select(Business).where(Business.slug == slug).options(
        selectinload(Business.services)
    )
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    return [
        {
            "id": s.id,
            "name": s.name,
            "description": s.description,
            "duration": s.duration,
            "price": s.price,
            "categoryId": s.category_id
        }
        for s in business.services
    ]


@router.get("/{slug}/masters")
async def get_business_masters(
    slug: str,
    db: AsyncSession = Depends(get_db)
) -> Any:
    """
    Get masters for a business (public endpoint).
    """
    stmt = select(Business).where(Business.slug == slug).options(
        selectinload(Business.masters).selectinload(Master.services)
    )
    result = await db.execute(stmt)
    business = result.scalars().first()

    if not business:
        raise HTTPException(status_code=404, detail="Business not found")

    return [
        {
            "id": m.id,
            "name": m.name,
            "services": [{"id": s.id, "name": s.name} for s in m.services]
        }
        for m in business.masters
    ]


@router.get("/booking/{booking_id}", response_model=schemas.BookingResponse)
async def get_booking_status(booking_id: str, db: AsyncSession = Depends(get_db)):
    """
    Public endpoint to get booking status (no auth required).
    Used by client page to poll for status updates after booking creation.
    """
    stmt = (
        select(Booking)
        .options(
            selectinload(Booking.service),
            selectinload(Booking.master),
            selectinload(Booking.business),
        )
        .where(Booking.id == booking_id)
    )
    result = await db.execute(stmt)
    booking = result.scalars().first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    return schemas.BookingResponse(
        id=str(booking.id),
        status=booking.status.value if hasattr(booking.status, 'value') else booking.status,
        start_at=booking.start_at,
        end_at=booking.end_at,
        date=booking.start_at.strftime("%Y-%m-%d"),
        time=booking.start_at.strftime("%H:%M"),
        service=schemas.BookingServiceInfo(
            id=str(booking.service.id),
            name=booking.service.name,
            duration=booking.service.duration,
            price=booking.service.price,
        ) if booking.service else None,
        master=schemas.BookingMasterInfo(
            id=str(booking.master.id),
            name=booking.master.name,
        ) if booking.master else None,
        business=schemas.BookingBusinessInfo(
            name=booking.business.name,
            address=booking.business.address,
            description=booking.business.description,
        ) if booking.business else None,
    )
