from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from sqlalchemy.orm import selectinload
from app.db.session import get_db
from app.models.booking import Booking
from app.schemas.booking import Booking as BookingSchema, BookingUpdate
from app.models.auth import User
from app.api import deps

router = APIRouter()

@router.get("/", response_model=List[BookingSchema])
async def read_bookings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100
) -> Any:
    """
    Retrieve bookings.
    """
    if not current_user.business_id:
        return []

    query = select(Booking).options(
        selectinload(Booking.service),
        selectinload(Booking.master)
    ).where(Booking.business_id == current_user.business_id).order_by(desc(Booking.start_at)).offset(skip).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()

@router.get("/{id}", response_model=BookingSchema)
async def read_booking(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Get booking by ID.
    """
    query = select(Booking).options(
        selectinload(Booking.service),
        selectinload(Booking.master)
    ).where(Booking.id == id, Booking.business_id == current_user.business_id)
    
    result = await db.execute(query)
    booking = result.scalars().first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    return booking

@router.patch("/{id}", response_model=BookingSchema)
async def update_booking_status(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    booking_in: BookingUpdate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Update booking status.
    """
    query = select(Booking).options(
        selectinload(Booking.service),
        selectinload(Booking.master)
    ).where(Booking.id == id, Booking.business_id == current_user.business_id)
    
    result = await db.execute(query)
    booking = result.scalars().first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    if booking_in.status:
        booking.status = booking_in.status
    
    # Can update other fields here if needed
    
    db.add(booking)
    await db.commit()
    await db.refresh(booking)
    
    # Notify client
    from app.services.notification import notification_service
    await notification_service.notify_client_booking_status(db, booking)

    return booking

@router.delete("/{id}")
async def delete_booking(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Delete a booking.
    """
    query = select(Booking).options(
        selectinload(Booking.service),
        selectinload(Booking.master),
        selectinload(Booking.business)
    ).where(Booking.id == id, Booking.business_id == current_user.business_id)

    result = await db.execute(query)
    booking = result.scalars().first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    # Notify client about deletion before deleting
    if booking.status not in ["cancelled"]:
        booking.status = "cancelled"
        from app.services.notification import notification_service
        await notification_service.notify_client_booking_status(db, booking)

    await db.delete(booking)
    await db.commit()
    return {"id": id, "message": "Booking deleted"}
