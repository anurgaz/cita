from typing import List, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from app.db.session import get_db
from app.models.catalog import Schedule
from app.schemas.schedule import Schedule as ScheduleSchema, ScheduleBatchUpdate
from app.api import deps
from app.models.auth import User
import uuid

router = APIRouter()

@router.get("", response_model=List[ScheduleSchema])
async def read_schedule(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user),
    masterId: Optional[str] = Query(None) # Match frontend query param
) -> Any:
    """
    Get schedule.
    """
    if not current_user.business_id:
        return []
        
    query = select(Schedule).where(Schedule.business_id == current_user.business_id)
    
    if masterId and masterId != 'any':
        query = query.where(Schedule.master_id == masterId)
    else:
        # If no masterId or 'any', maybe return business default schedule?
        # Current logic: Schedule table might store general schedule with master_id=None
        query = query.where(Schedule.master_id.is_(None))

    result = await db.execute(query)
    # Backend fields are snake_case (start_time). Schema expects CamelCase (startTime).
    # We need to map or trust Pydantic field aliases if configured.
    # Actually, simpler: Use backend field names in schema if we can, or manual map.
    # In `app/models/catalog.py`: `start_time`, `end_time`.
    # In `app/schemas/schedule.py`: `startTime`, `endTime`.
    # Pydantic `populate_by_name=True` works if we initialize properly.
    # But `from_attributes=True` maps object attributes.
    # It will try `obj.startTime` which fails.
    # WE NEED TO FIX SCEMA aliases.
    
    schedules = result.scalars().all()
    # Manual Mapping or Validation fix needed?
    # Let's fix schema next step if this fails.
    # Better: Fix schema now.
    return [
        ScheduleSchema(
            id=s.id,
            business_id=s.business_id,
            master_id=s.master_id,
            dayOfWeek=s.day_of_week,
            startTime=s.start_time,
            endTime=s.end_time,
            isActive=s.is_active,
            breakStartTime=s.break_start_time,
            breakEndTime=s.break_end_time
        ) for s in schedules
    ]

# Frontend `scheduleAPI` has:
# getAll(masterId?)
# createMasterSchedule(masterId) - creates defaults?
# deleteMasterSchedule(masterId)
# update(id, data)

@router.post("/master/{master_id}", response_model=List[ScheduleSchema])
async def create_master_schedule(
    master_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Create default schedule for a master.
    """
    # Check if exists
    stmt = select(Schedule).where(Schedule.master_id == master_id)
    result = await db.execute(stmt)
    if result.scalars().first():
         # Already exists
         return [] # Or return existing

    # Create 7 days default
    new_schedules = []
    for day in range(1, 8):
        # Default: 10:00 - 21:00, inactive on Sunday (? just assumption)
        sch = Schedule(
            business_id=current_user.business_id,
            master_id=master_id,
            day_of_week=day,
            start_time="10:00",
            end_time="21:00",
            is_active=True # Default active
        )
        db.add(sch)
        new_schedules.append(sch)
    
    await db.commit()
    # Return formatted schema
    return [
        ScheduleSchema(
            id=s.id,
            business_id=s.business_id,
            master_id=s.master_id,
            dayOfWeek=s.day_of_week,
            startTime=s.start_time,
            endTime=s.end_time,
            isActive=s.is_active,
            breakStartTime=s.break_start_time,
            breakEndTime=s.break_end_time
        ) for s in new_schedules
    ]

@router.delete("/master/{master_id}")
async def delete_master_schedule(
    master_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    stmt = delete(Schedule).where(Schedule.master_id == master_id, Schedule.business_id == current_user.business_id)
    await db.execute(stmt)
    await db.commit()
    return {"message": "Schedule deleted"}

@router.put("/{id}", response_model=ScheduleSchema)
async def update_schedule(
    id: str,
    data: dict = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    stmt = select(Schedule).where(Schedule.id == id, Schedule.business_id == current_user.business_id)
    result = await db.execute(stmt)
    schedule = result.scalars().first()
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")
    
    # Accept both camelCase (direct) and snake_case (auto-converted by frontend apiCall)
    if "startTime" in data: schedule.start_time = data["startTime"]
    elif "start_time" in data: schedule.start_time = data["start_time"]
    if "endTime" in data: schedule.end_time = data["endTime"]
    elif "end_time" in data: schedule.end_time = data["end_time"]
    if "isActive" in data: schedule.is_active = data["isActive"]
    elif "is_active" in data: schedule.is_active = data["is_active"]
    if "breakStartTime" in data: schedule.break_start_time = data["breakStartTime"]
    elif "break_start_time" in data: schedule.break_start_time = data["break_start_time"]
    if "breakEndTime" in data: schedule.break_end_time = data["breakEndTime"]
    elif "break_end_time" in data: schedule.break_end_time = data["break_end_time"]
    
    db.add(schedule)
    await db.commit()
    await db.refresh(schedule)
    
    return ScheduleSchema(
            id=schedule.id,
            business_id=schedule.business_id,
            master_id=schedule.master_id,
            dayOfWeek=schedule.day_of_week,
            startTime=schedule.start_time,
            endTime=schedule.end_time,
            isActive=schedule.is_active,
            breakStartTime=schedule.break_start_time,
            breakEndTime=schedule.break_end_time
        )
