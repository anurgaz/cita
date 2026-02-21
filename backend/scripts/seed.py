import asyncio
import sys
import os
from datetime import datetime, date

# Add parent dir to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.models import Business, Service, Master, Category, Schedule, User

async def seed():
    print("🌱 Seeding Database with Test Data...")
    
    engine = create_async_engine(settings.DATABASE_URL)
    AsyncSessionLocal = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with AsyncSessionLocal() as session:
        # 1. Create Business
        slug = "beauty-studio"
        existing = await session.get(Business, "beauty-123") # Mock ID check or just query slug?
        # Let's clean up or just add if not exists
        
        # Simple cleanup for testing re-runs
        # await session.execute("TRUNCATE TABLE businesses CASCADE") 
        # (Commented out to be safe, assume empty DB for now)

        business = Business(
            id="beauty-123",
            slug=slug,
            name="Beauty Studio Premium",
            description="Best beauty services in town",
            phone="77071234567",
            email="info@beauty.kz",
            address="Almaty, Dostyk 123"
        )
        session.add(business)
        
        # 2. Category
        cat = Category(id="cat-1", name="Haircuts", business_id=business.id)
        session.add(cat)

        # 3. Services
        srv1 = Service(
            id="srv-1", 
            name="Men's Haircut", 
            duration=45, 
            price=5000.0, 
            business_id=business.id,
            category_id=cat.id
        )
        srv2 = Service(
            id="srv-2", 
            name="Beard Trim", 
            duration=30, 
            price=3000.0, 
            business_id=business.id,
            category_id=cat.id
        )
        session.add(srv1)
        session.add(srv2)

        # 4. Master
        master = Master(
            id="master-1",
            name="Alex Master",
            business_id=business.id
        )
        session.add(master)

        # 5. Master <-> Services (Requires flush to get IDs if generated, but we set them manually)
        # SQLAlchemy requires appending to relationship or inserting to association table manually.
        # Since we have M2M table model not explicitly mapped to ORM class in many examples but here likely just Append.
        # Check models/catalog.py -> Master.services is relationship.
        # await session.flush()
        # master.services.append(srv1) # This needs helper or loaded relationship. 
        # Simpler: Insert to association table directly if we didn't setup complex ORM back-populates fully or avoiding lazy load issues.
        # Let's try ORM append.
        master.services.append(srv1)
        master.services.append(srv2)

        # 6. Schedule (Mon-Fri 10:00 - 19:00, Break 13-14)
        for day in range(0, 5): # 0=Mon to 4=Fri
            sch = Schedule(
                day_of_week=day,
                start_time="10:00",
                end_time="19:00",
                break_start_time="13:00",
                break_end_time="14:00",
                is_active=True,
                business_id=business.id,
                master_id=master.id
            )
            session.add(sch)
        
        await session.commit()
    
    await engine.dispose()
    print("✅ Seeding Complete!")
    print(f"🌍 Public API ready at: https://{settings.DOMAIN}/api/v1/public/{slug}")

if __name__ == "__main__":
    asyncio.run(seed())
