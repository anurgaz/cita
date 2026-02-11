from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from datetime import datetime, timedelta

from app.db.session import get_db
from app.models.booking import Booking, RescheduleProposal, RescheduleStatus
from app.models.auth import User
from app.api import deps

router = APIRouter()


class CreateProposalRequest(BaseModel):
    proposed_date: str  # ISO date string "YYYY-MM-DD"
    proposed_time: str  # "HH:MM"


class ProposalResponse(BaseModel):
    id: str
    booking_id: str
    old_date: datetime
    old_time: str
    proposed_date: datetime
    proposed_time: str
    proposed_by: str
    status: str
    expires_at: datetime
    created_at: datetime

    class Config:
        from_attributes = True


@router.post("/{booking_id}", response_model=ProposalResponse)
async def create_reschedule_proposal(
    *,
    db: AsyncSession = Depends(get_db),
    booking_id: str,
    data: CreateProposalRequest,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Create a reschedule proposal for a booking (provider, web).
    """
    if not current_user.business_id:
        raise HTTPException(status_code=400, detail="No business associated")

    # 1. Fetch booking, verify ownership
    stmt = select(Booking).options(
        selectinload(Booking.business),
        selectinload(Booking.service),
        selectinload(Booking.master)
    ).where(
        Booking.id == booking_id,
        Booking.business_id == current_user.business_id
    )
    result = await db.execute(stmt)
    booking = result.scalars().first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    if booking.status not in ["pending", "confirmed"]:
        raise HTTPException(status_code=409, detail="Booking cannot be rescheduled in current status")

    # 2. Check no pending proposal exists
    pending_stmt = select(RescheduleProposal).where(
        RescheduleProposal.booking_id == booking_id,
        RescheduleProposal.status == RescheduleStatus.PENDING
    )
    pending_result = await db.execute(pending_stmt)
    if pending_result.scalars().first():
        raise HTTPException(status_code=409, detail="A pending proposal already exists for this booking")

    # 3. Parse proposed datetime
    proposed_dt = datetime.combine(
        datetime.strptime(data.proposed_date, "%Y-%m-%d").date(),
        datetime.strptime(data.proposed_time, "%H:%M").time()
    )

    # 4. Create proposal
    old_date = booking.start_at
    if old_date.tzinfo:
        old_date = old_date.replace(tzinfo=None)

    proposal = RescheduleProposal(
        booking_id=booking_id,
        old_date=old_date,
        old_time=booking.start_at.strftime("%H:%M"),
        proposed_date=proposed_dt,
        proposed_time=data.proposed_time,
        proposed_by="PROVIDER_WEB",
        status=RescheduleStatus.PENDING,
        expires_at=datetime.utcnow() + timedelta(hours=24)
    )
    db.add(proposal)
    await db.commit()
    await db.refresh(proposal)

    # 5. Notify client
    proposal.booking = booking
    from app.services.notification import notification_service
    await notification_service.notify_client_reschedule_proposal(db, proposal)

    return proposal


@router.get("/{booking_id}", response_model=List[ProposalResponse])
async def get_reschedule_proposals(
    *,
    db: AsyncSession = Depends(get_db),
    booking_id: str,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Get all reschedule proposals for a booking (provider, web).
    """
    if not current_user.business_id:
        raise HTTPException(status_code=400, detail="No business associated")

    # Verify booking ownership
    booking_stmt = select(Booking).where(
        Booking.id == booking_id,
        Booking.business_id == current_user.business_id
    )
    booking_result = await db.execute(booking_stmt)
    if not booking_result.scalars().first():
        raise HTTPException(status_code=404, detail="Booking not found")

    # Get proposals
    stmt = select(RescheduleProposal).where(
        RescheduleProposal.booking_id == booking_id
    ).order_by(RescheduleProposal.created_at.desc())
    result = await db.execute(stmt)
    proposals = list(result.scalars().all())

    # Lazy expiration: mark overdue PENDING proposals as EXPIRED
    now = datetime.utcnow()
    for p in proposals:
        if p.status == RescheduleStatus.PENDING and p.expires_at < now:
            p.status = RescheduleStatus.EXPIRED
            db.add(p)

    await db.commit()

    return proposals
