from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app.core.config import settings

# Create Async Engine
# echo=True allows us to see generated SQL (good for dev)
engine = create_async_engine(settings.DATABASE_URL, echo=False)

# Create Session Factory
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)

# Dependency for FastAPI Endpoints
async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
