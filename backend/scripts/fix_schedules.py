"""
Fix schedules for businesses with incorrect working days.

This script fixes the schedule for businesses where the default schedule
was incorrectly set (Saturday as working day).
"""
import asyncio
import sys
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

# Import models
sys.path.insert(0, '/root/cita-backend-v2')
from app.models.business import Business
from app.models.schedule import Schedule

async def fix_schedules():
    """Fix schedules for specific businesses."""
    # Connect to database
    DATABASE_URL = "postgresql+asyncpg://postgres:postgres@db:5432/cita_db"
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        # Fix business 8888328382 (Mon-Wed working, Thu-Sun non-working)
        print("\n=== Fixing business 8888328382 ===")
        stmt = select(Business).where(Business.slug == '8888328382')
        result = await session.execute(stmt)
        business = result.scalars().first()

        if business:
            print(f"Found: {business.name} (ID: {business.id})")

            # Update Thursday (3) and Friday (4) to non-working
            stmt = update(Schedule).where(
                Schedule.business_id == business.id,
                Schedule.day_of_week.in_([3, 4]),
                Schedule.master_id.is_(None)
            ).values(is_active=False)

            await session.execute(stmt)
            await session.commit()

            print("✅ Set Thursday and Friday to non-working")

            # Show updated schedule
            stmt = select(Schedule).where(
                Schedule.business_id == business.id,
                Schedule.master_id.is_(None)
            ).order_by(Schedule.day_of_week)

            result = await session.execute(stmt)
            schedules = result.scalars().all()

            days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
            print("\nUpdated schedule:")
            for s in schedules:
                status = "✅ WORKING" if s.is_active else "❌ OFF"
                print(f"  {s.day_of_week} ({days[s.day_of_week]}): {status}")
        else:
            print("❌ Business not found")

        # Fix business 8283283828 if needed
        print("\n=== Checking business 8283283828 ===")
        stmt = select(Business).where(Business.slug == '8283283828')
        result = await session.execute(stmt)
        business = result.scalars().first()

        if business:
            print(f"Found: {business.name} (ID: {business.id})")
            print("ℹ️  This business needs manual review - please specify which days should be working")
        else:
            print("❌ Business not found")

if __name__ == "__main__":
    asyncio.run(fix_schedules())
