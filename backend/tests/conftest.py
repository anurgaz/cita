"""
Test configuration and fixtures for FastAPI backend tests.
"""
import os
import sys

# Set test database URL before importing app
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"

import asyncio
import pytest
from typing import AsyncGenerator, Generator
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import StaticPool

# Now import app modules
from app.main import app
from app.db.session import get_db
from app.models.base import Base
from app.models.auth import User, Business
from app.models.catalog import Service, Master, Category, Schedule
from app.models.booking import Booking
from app.models.notification import Subscription
from app.core.security import get_password_hash, create_access_token

# Test database URL (SQLite in-memory for tests)
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture(scope="session")
def event_loop() -> Generator:
    """Create an instance of the default event loop for the test session."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope="function")
async def async_engine():
    """Create async engine for each test."""
    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        echo=False
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

    await engine.dispose()


@pytest.fixture(scope="function")
async def db_session(async_engine) -> AsyncGenerator[AsyncSession, None]:
    """Create a new database session for each test."""
    async_session_maker = async_sessionmaker(
        async_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autocommit=False,
        autoflush=False
    )

    async with async_session_maker() as session:
        yield session


@pytest.fixture(scope="function")
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Create test client with overridden database dependency."""

    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()


@pytest.fixture
async def test_business(db_session: AsyncSession) -> Business:
    """Create a test business."""
    business = Business(
        slug="test-business",
        name="Test Business",
        phone="77001234567",
        email="test@business.com",
        address="Test Address 123"
    )
    db_session.add(business)
    await db_session.commit()
    await db_session.refresh(business)
    return business


@pytest.fixture
async def test_user(db_session: AsyncSession, test_business: Business) -> User:
    """Create a test user."""
    user = User(
        email="admin@test.com",
        password_hash=get_password_hash("testpassword123"),
        full_name="Test Admin",
        business_id=test_business.id,
        role="ADMIN"
    )
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)
    return user


@pytest.fixture
async def auth_headers(test_user: User) -> dict:
    """Create authorization headers with valid token."""
    token = create_access_token(subject=test_user.id)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
async def test_category(db_session: AsyncSession, test_business: Business) -> Category:
    """Create a test category."""
    category = Category(
        name="Test Category",
        business_id=test_business.id
    )
    db_session.add(category)
    await db_session.commit()
    await db_session.refresh(category)
    return category


@pytest.fixture
async def test_service(db_session: AsyncSession, test_business: Business, test_category: Category) -> Service:
    """Create a test service."""
    service = Service(
        name="Test Service",
        description="Test service description",
        duration=60,
        price=5000.0,
        business_id=test_business.id,
        category_id=test_category.id
    )
    db_session.add(service)
    await db_session.commit()
    await db_session.refresh(service)
    return service


@pytest.fixture
async def test_master(db_session: AsyncSession, test_business: Business) -> Master:
    """Create a test master."""
    master = Master(
        name="Test Master",
        business_id=test_business.id
    )
    db_session.add(master)
    await db_session.commit()
    await db_session.refresh(master)
    return master


@pytest.fixture
async def test_schedule(db_session: AsyncSession, test_business: Business) -> list[Schedule]:
    """Create test schedules for all days."""
    schedules = []
    for day in range(7):
        schedule = Schedule(
            business_id=test_business.id,
            master_id=None,
            day_of_week=day,
            start_time="09:00",
            end_time="18:00",
            break_start_time="13:00",
            break_end_time="14:00",
            is_active=day < 5  # Mon-Fri active
        )
        db_session.add(schedule)
        schedules.append(schedule)

    await db_session.commit()
    for s in schedules:
        await db_session.refresh(s)
    return schedules


@pytest.fixture
async def test_booking(
    db_session: AsyncSession,
    test_business: Business,
    test_service: Service,
    test_master: Master
) -> Booking:
    """Create a test booking."""
    from datetime import datetime, timedelta

    start_at = datetime.now() + timedelta(days=1)
    start_at = start_at.replace(hour=10, minute=0, second=0, microsecond=0)

    booking = Booking(
        business_id=test_business.id,
        service_id=test_service.id,
        master_id=test_master.id,
        first_name="Test Client",
        phone="77009876543",
        start_at=start_at,
        end_at=start_at + timedelta(minutes=test_service.duration),
        status="pending",
        price_snapshot=test_service.price
    )
    db_session.add(booking)
    await db_session.commit()
    await db_session.refresh(booking)
    return booking
