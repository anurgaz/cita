import asyncio
import sys
import os

# Add parent dir to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select
from app.core.config import settings
from app.models.auth import User, Business
from app.core.security import get_password_hash

async def create_user():
    email = "admin@cita.kz"
    password = "password123"
    
    print(f"🌱 Creating user {email}...")
    
    engine = create_async_engine(settings.DATABASE_URL)
    AsyncSessionLocal = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with AsyncSessionLocal() as session:
        # Check if user exists
        result = await session.execute(select(User).where(User.email == email))
        existing_user = result.scalars().first()
        
        if existing_user:
            print(f"⚠️ User {email} already exists. Updating password...")
            existing_user.password_hash = get_password_hash(password)
            existing_user.full_name = "Admin User"
        else:
            # Find business to attach to
            result = await session.execute(select(Business))
            business = result.scalars().first()
            
            if not business:
                print("⚠️ No business found! Creating a default one...")
                business = Business(
                    # uuid will be auto generated if default is set, or we set one
                    name="My Business",
                    slug="my-business",
                    phone="+77000000000",
                    email="business@cita.kz",
                    address="Almaty"
                )
                session.add(business)
                await session.flush() # to get ID
            
            print(f"🏢 Linking to Business: {business.name} ({business.id})")

            new_user = User(
                email=email,
                password_hash=get_password_hash(password),
                full_name="Admin User",
                business_id=business.id,
                role="ADMIN"
            )
            session.add(new_user)
            print("✅ User created.")
            
        await session.commit()
        
    await engine.dispose()
    print(f"\n🔑 Credentials:\nEmail: {email}\nPassword: {password}")

if __name__ == "__main__":
    asyncio.run(create_user())
