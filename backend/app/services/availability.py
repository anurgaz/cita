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
            Booking.status.notin_(["cancelled", "rejected"]),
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

    @classmethod
    async def get_aggregated_busy_intervals(
        cls,
        db: AsyncSession,
        business_id: str,
        query_date: date
    ) -> Tuple[str, str, List[Tuple[str, str]]]:
        """
        Calculates availability across ALL masters.
        Returns: (overall_work_start, overall_work_end, list_of_intervals_where_NO_master_is_available)
        """
        # 1. Fetch all masters
        stmt = select(Master).where(Master.business_id == business_id)
        result = await db.execute(stmt)
        masters = result.scalars().all()

        if not masters:
            # Fallback to business default logic
            sched = await cls.get_day_schedule(db, business_id, None, query_date)
            if not sched:
                return "00:00", "00:00", []
            busy = []
            if sched.break_start_time and sched.break_end_time:
                busy.append((sched.break_start_time, sched.break_end_time))
            return sched.start_time, sched.end_time, busy

        # 2. Initialize aggregation
        # We'll use a minute-resolution array to count available masters
        # 0 to 1440 minutes
        availability_map = [0] * 1440
        
        overall_start_min = 1440
        overall_end_min = 0
        has_working_master = False

        for m in masters:
            # Get Schedule
            schedule = await cls.get_day_schedule(db, business_id, m.id, query_date)
            if not schedule:
                continue

            has_working_master = True
            
            # Parse working hours
            start = cls._time_str_to_minutes(schedule.start_time)
            end = cls._time_str_to_minutes(schedule.end_time)
            
            overall_start_min = min(overall_start_min, start)
            overall_end_min = max(overall_end_min, end)

            # Mark working hours as +1 availability
            for i in range(start, end):
                availability_map[i] += 1

            # Get Breaks & Bookings (exclude them)
            # Break
            if schedule.break_start_time and schedule.break_end_time:
                b_start = cls._time_str_to_minutes(schedule.break_start_time)
                b_end = cls._time_str_to_minutes(schedule.break_end_time)
                for i in range(b_start, b_end):
                    availability_map[i] -= 1

            # Bookings
            bookings = await cls.get_bookings_for_date(db, m.id, query_date)
            for b in bookings:
                # Naive time conversion (assuming local time stored or UTC consistent)
                b_start = b.start_at.hour * 60 + b.start_at.minute
                b_end = b.end_at.hour * 60 + b.end_at.minute
                
                # Clamp to day boundaries
                b_start = max(0, min(1440, b_start))
                b_end = max(0, min(1440, b_end))

                for i in range(b_start, b_end):
                    availability_map[i] -= 1

        if not has_working_master:
            return "00:00", "00:00", []

        # 3. Convert availability map back to busy intervals (where count <= 0)
        # We only care about the range [overall_start_min, overall_end_min]
        busy_intervals = []
        current_busy_start = None

        for i in range(overall_start_min, overall_end_min):
            is_available = availability_map[i] > 0
            
            if not is_available:
                if current_busy_start is None:
                    current_busy_start = i
            else:
                if current_busy_start is not None:
                    busy_intervals.append((current_busy_start, i))
                    current_busy_start = None
        
        # Close pending interval
        if current_busy_start is not None:
            busy_intervals.append((current_busy_start, overall_end_min))

        return (
            cls._minutes_to_time_str(overall_start_min),
            cls._minutes_to_time_str(overall_end_min),
            [
                (cls._minutes_to_time_str(s), cls._minutes_to_time_str(e))
                for s, e in busy_intervals
            ]
        )
