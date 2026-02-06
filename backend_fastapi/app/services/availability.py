from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from datetime import date, datetime, timedelta
from typing import List, Optional, Tuple

from app.models import Schedule, Booking, Master, Service

class AvailabilityService:
    @staticmethod
    async def get_day_schedule(
        db: AsyncSession, 
        business_id: str, 
        master_id: Optional[str], 
        query_date: date
    ) -> Optional[Schedule]:
        """
        Get the relevant schedule for a specific master (or business default) 
        on a specific day of the week.
        Priority: Master Specific Schedule > Business Default Schedule
        """
        day_of_week = query_date.weekday() # 0=Monday, 6=Sunday
        # Adjust to match our DB convention if needed (legacy might use 0=Sunday)
        # Python weekday: 0=Mon, 6=Sun. 
        # Prisma schema said: 0=Sunday, 1=Monday.
        # Let's align with Python for V2 internally, but if we migrate data we must match.
        # Let's assume V2 uses Python standard: 0=Mon, 6=Sun.
        # If legacy data uses 0=Sun, we map it. 
        # PLAN: Use Python standard (0=Mon) for new system.
        
        # 1. Try Master Schedule
        if master_id:
            stmt = select(Schedule).where(
                Schedule.business_id == business_id,
                Schedule.master_id == master_id,
                Schedule.day_of_week == day_of_week,
                Schedule.is_active == True
            )
            result = await db.execute(stmt)
            schedule = result.scalars().first()
            if schedule:
                return schedule

        # 2. Key Assumption: If no master schedule, check business general schedule (master_id is NULL)
        # This depends on business logic. Usually masters have their own. 
        # If the system supports "Store Hours", we check that.
        stmt = select(Schedule).where(
            Schedule.business_id == business_id,
            Schedule.master_id.is_(None),
            Schedule.day_of_week == day_of_week,
            Schedule.is_active == True
        )
        result = await db.execute(stmt)
        return result.scalars().first()

    @staticmethod
    async def get_bookings_for_date(
        db: AsyncSession,
        master_id: str,
        query_date: date
    ) -> List[Booking]:
        """
        Fetch all active bookings for a master on a given date.
        """
        # Create datetime range for the whole day
        start_of_day = datetime.combine(query_date, datetime.min.time())
        end_of_day = datetime.combine(query_date, datetime.max.time())
        
        # We need timezone aware comparison if DB is timezone aware.
        # Assuming naive for simplicity in this MVP or UTC.
        # Better: app logic handles timezone. 
        
        stmt = select(Booking).where(
            Booking.master_id == master_id,
            Booking.status.not_in(["cancelled", "rejected"]),
            # Check overlap with the day
            Booking.start_at >= start_of_day,
            Booking.start_at < end_of_day
        ).order_by(Booking.start_at)
        
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    def _time_str_to_minutes(time_str: str) -> int:
        """Helper: '09:30' -> 570 minutes"""
        h, m = map(int, time_str.split(':'))
        return h * 60 + m

    @staticmethod
    def _minutes_to_time_str(minutes: int) -> str:
        """Helper: 570 -> '09:30'"""
        h = minutes // 60
        m = minutes % 60
        return f"{h:02d}:{m:02d}"

    @classmethod
    async def get_busy_intervals(
        cls,
        db: AsyncSession,
        business_id: str,
        master_id: str,
        query_date: date
    ) -> List[Tuple[str, str]]:
        """
        Returns a list of busy intervals ["HH:MM", "HH:MM"]
        Includes:
        1. Non-working hours (before start, after end) - actually simpler to just return working window + busy slots inside
        2. Break times
        3. Bookings
        """
        schedule = await cls.get_day_schedule(db, business_id, master_id, query_date)
        if not schedule:
            return [] # Or indicate closed?

        bookings = await cls.get_bookings_for_date(db, master_id, query_date)
        
        busy: List[Tuple[int, int]] = []

        # 1. Break Time
        if schedule.break_start_time and schedule.break_end_time:
            busy.append((
                cls._time_str_to_minutes(schedule.break_start_time),
                cls._time_str_to_minutes(schedule.break_end_time)
            ))

        # 2. Bookings
        for b in bookings:
            # Convert datetime to minutes from start of day
            # Assuming b.start_at is datetime
            # We strictly need local time logic here. 
            # For MVP, assume the stored datetime is effectively local or we strip tz
            start_min = b.start_at.hour * 60 + b.start_at.minute
            end_min = b.end_at.hour * 60 + b.end_at.minute
            busy.append((start_min, end_min))
        
        # Sort and merge overlapping intervals
        busy.sort(key=lambda x: x[0])
        
        merged: List[Tuple[int, int]] = []
        if busy:
            curr_start, curr_end = busy[0]
            for next_start, next_end in busy[1:]:
                if next_start < curr_end: # Overlap
                    curr_end = max(curr_end, next_end)
                else:
                    merged.append((curr_start, curr_end))
                    curr_start, curr_end = next_start, next_end
            merged.append((curr_start, curr_end))
            
        # Convert back to strings
        return [
            (cls._minutes_to_time_str(s), cls._minutes_to_time_str(e))
            for s, e in merged
        ]

