"""
Idempotent Demo Data Seed Script for Cita Booking System

Creates:
- 2 categories (Стрижки, Окрашивание)
- 8 services (6 with categories, 2 without)
- 3 masters (Анна, Мария, Дмитрий)
- Master-Service associations
- Personal schedules for each master

Usage:
    python -m scripts.seed_demo_data

Or via endpoint:
    POST /api/v1/seed-demo (SuperAdmin only, auto-deletes after execution)
"""

import asyncio
import logging
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker

from app.core.config import settings
from app.models.auth import Business
from app.models.catalog import Category, Service, Master, Schedule, master_services

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class DemoDataSeeder:
    """Idempotent seeder for demo business data"""

    def __init__(self, db: AsyncSession, business_slug: str = "7017017001"):
        self.db = db
        self.business_slug = business_slug
        self.business: Optional[Business] = None

    async def run(self):
        """Main entry point - runs all seed operations in transaction"""
        logger.info("=" * 60)
        logger.info("Starting Demo Data Seed Process")
        logger.info("=" * 60)

        try:
            # Step 1: Ensure demo business exists
            await self._ensure_business()

            # Step 2: Create categories
            category_haircuts = await self._upsert_category("Стрижки")
            category_coloring = await self._upsert_category("Окрашивание")

            # Step 3: Create services
            # Category "Стрижки"
            service_mens_haircut = await self._upsert_service(
                name="Мужская стрижка",
                price=13000,
                duration=30,
                category=category_haircuts,
                description="Классическая мужская стрижка"
            )
            service_womens_haircut = await self._upsert_service(
                name="Женская стрижка",
                price=20800,
                duration=60,
                category=category_haircuts,
                description="Женская стрижка любой сложности"
            )
            service_kids_haircut = await self._upsert_service(
                name="Детская стрижка",
                price=10400,
                duration=30,
                category=category_haircuts,
                description="Стрижка для детей до 12 лет"
            )

            # Category "Окрашивание"
            service_root_coloring = await self._upsert_service(
                name="Окрашивание корней",
                price=18200,
                duration=90,
                category=category_coloring,
                description="Окрашивание отросших корней"
            )
            service_full_coloring = await self._upsert_service(
                name="Полное окрашивание",
                price=36400,
                duration=120,
                category=category_coloring,
                description="Полное окрашивание волос"
            )
            service_toning = await self._upsert_service(
                name="Тонирование",
                price=23400,
                duration=90,
                category=category_coloring,
                description="Тонирование волос"
            )

            # Services without category
            service_styling = await self._upsert_service(
                name="Укладка",
                price=15600,
                duration=45,
                category=None,
                description="Профессиональная укладка волос"
            )
            service_mask = await self._upsert_service(
                name="Уходовая маска",
                price=13000,
                duration=60,
                category=None,
                description="Восстанавливающая маска для волос"
            )

            # Step 4: Create masters
            master_anna = await self._upsert_master("Анна")
            master_maria = await self._upsert_master("Мария")
            master_dmitry = await self._upsert_master("Дмитрий")

            # Step 5: Associate masters with services
            # Анна: все стрижки + укладка
            await self._associate_master_services(
                master_anna,
                [service_mens_haircut, service_womens_haircut, service_kids_haircut, service_styling]
            )

            # Мария: все окрашивания + уходовая маска
            await self._associate_master_services(
                master_maria,
                [service_root_coloring, service_full_coloring, service_toning, service_mask]
            )

            # Дмитрий: все услуги
            await self._associate_master_services(
                master_dmitry,
                [
                    service_mens_haircut, service_womens_haircut, service_kids_haircut,
                    service_root_coloring, service_full_coloring, service_toning,
                    service_styling, service_mask
                ]
            )

            # Step 6: Create schedules
            # Анна: Пн-Пт 09:00–18:00
            await self._create_schedule(master_anna, days=[0, 1, 2, 3, 4], start="09:00", end="18:00")

            # Мария: Пн-Сб 10:00–19:00
            await self._create_schedule(master_maria, days=[0, 1, 2, 3, 4, 5], start="10:00", end="19:00")

            # Дмитрий: Пн-Пт 12:00–20:00
            await self._create_schedule(master_dmitry, days=[0, 1, 2, 3, 4], start="12:00", end="20:00")

            # Commit transaction
            await self.db.commit()

            logger.info("=" * 60)
            logger.info("✅ Demo data successfully seeded!")
            logger.info(f"Business: {self.business.name} (slug: {self.business.slug})")
            logger.info(f"Categories: 2")
            logger.info(f"Services: 8")
            logger.info(f"Masters: 3")
            logger.info("=" * 60)

            return {
                "status": "success",
                "message": "Demo data successfully seeded",
                "business_slug": self.business.slug,
                "stats": {
                    "categories": 2,
                    "services": 8,
                    "masters": 3
                }
            }

        except Exception as e:
            await self.db.rollback()
            logger.error(f"❌ Error during seeding: {e}")
            raise

    async def _ensure_business(self):
        """Get or create business by slug"""
        stmt = select(Business).where(Business.slug == self.business_slug)
        result = await self.db.execute(stmt)
        business = result.scalars().first()

        if not business:
            logger.info(f"Creating business with slug: {self.business_slug}")
            business = Business(
                slug=self.business_slug,
                name="Demo Beauty Salon",
                description="Демонстрационный салон красоты для тестирования",
                phone="+77017017001",
                email="demo@cita.kz",
                address="ул. Абая 1, Алматы"
            )
            self.db.add(business)
            await self.db.flush()
            logger.info(f"✅ Created business: {business.name} (slug: {business.slug})")
        else:
            logger.info(f"✅ Using existing business: {business.name} (slug: {business.slug})")

        self.business = business

    async def _upsert_category(self, name: str) -> Category:
        """Create or update category"""
        stmt = select(Category).where(
            Category.name == name,
            Category.business_id == self.business.id
        )
        result = await self.db.execute(stmt)
        category = result.scalars().first()

        if not category:
            category = Category(
                name=name,
                business_id=self.business.id
            )
            self.db.add(category)
            await self.db.flush()
            logger.info(f"✅ Created category: {name}")
        else:
            logger.info(f"⏭️  Category already exists: {name}")

        return category

    async def _upsert_service(
        self,
        name: str,
        price: float,
        duration: int,
        category: Optional[Category],
        description: str = ""
    ) -> Service:
        """Create or update service"""
        stmt = select(Service).where(
            Service.name == name,
            Service.business_id == self.business.id
        )
        result = await self.db.execute(stmt)
        service = result.scalars().first()

        if not service:
            service = Service(
                name=name,
                price=price,
                duration=duration,
                description=description,
                business_id=self.business.id,
                category_id=category.id if category else None
            )
            self.db.add(service)
            await self.db.flush()
            logger.info(f"✅ Created service: {name} ({price} KZT, {duration} min)")
        else:
            # Update existing service
            service.price = price
            service.duration = duration
            service.description = description
            service.category_id = category.id if category else None
            await self.db.flush()
            logger.info(f"🔄 Updated service: {name} ({price} KZT, {duration} min)")

        return service

    async def _upsert_master(self, name: str) -> Master:
        """Create or get master"""
        stmt = select(Master).where(
            Master.name == name,
            Master.business_id == self.business.id
        )
        result = await self.db.execute(stmt)
        master = result.scalars().first()

        if not master:
            master = Master(
                name=name,
                business_id=self.business.id
            )
            self.db.add(master)
            await self.db.flush()
            logger.info(f"✅ Created master: {name}")
        else:
            logger.info(f"⏭️  Master already exists: {name}")

        return master

    async def _associate_master_services(self, master: Master, services: list[Service]):
        """Associate master with services (idempotent)"""
        # Reload master with services relationship
        from sqlalchemy.orm import selectinload
        stmt = select(Master).where(Master.id == master.id).options(selectinload(Master.services))
        result = await self.db.execute(stmt)
        master_with_services = result.scalars().first()

        # Get existing associations
        existing_service_ids = {s.id for s in master_with_services.services}

        for service in services:
            if service.id not in existing_service_ids:
                master_with_services.services.append(service)
                logger.info(f"  ↳ Linked {master.name} → {service.name}")
            else:
                logger.info(f"  ⏭️  {master.name} already linked to {service.name}")

        await self.db.flush()

    async def _create_schedule(
        self,
        master: Master,
        days: list[int],
        start: str,
        end: str
    ):
        """Create schedule for master (idempotent)"""
        # IMPORTANT: Delete ALL old schedules for this master first
        # This fixes the issue with mixed weekday numbering (old: 0=Sunday, new: 0=Monday)
        from sqlalchemy import delete
        delete_stmt = delete(Schedule).where(Schedule.master_id == master.id)
        await self.db.execute(delete_stmt)
        await self.db.flush()
        logger.info(f"  ✓ Cleared old schedules for {master.name}")

        for day in days:
            # Check if schedule exists
            stmt = select(Schedule).where(
                Schedule.master_id == master.id,
                Schedule.day_of_week == day
            )
            result = await self.db.execute(stmt)
            schedule = result.scalars().first()

            if not schedule:
                schedule = Schedule(
                    day_of_week=day,
                    start_time=start,
                    end_time=end,
                    is_active=True,
                    business_id=self.business.id,
                    master_id=master.id
                )
                self.db.add(schedule)
                day_names = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
                logger.info(f"  ↳ Schedule for {master.name}: {day_names[day]} {start}-{end}")
            else:
                # Update existing
                schedule.start_time = start
                schedule.end_time = end
                schedule.is_active = True

        await self.db.flush()


async def seed_demo_data():
    """Standalone function to run seeding"""
    # Create async engine
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    async_session_maker = async_sessionmaker(engine, expire_on_commit=False)

    async with async_session_maker() as session:
        seeder = DemoDataSeeder(session)
        result = await seeder.run()
        return result


if __name__ == "__main__":
    # Run as standalone script
    asyncio.run(seed_demo_data())
