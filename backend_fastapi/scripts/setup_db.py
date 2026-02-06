import asyncio
import asyncpg
import sys
import os

# Add parent dir to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings

async def create_db():
    user = settings.DATABASE_URL.split("://")[1].split("@")[0]
    db_name = "booking_db"
    
    print(f"🔧 Connecting to 'postgres' to create '{db_name}'...")
    try:
        conn = await asyncpg.connect(user=user, database="postgres", host="localhost", port="5432")
        
        # Check if exists
        exists = await conn.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", db_name)
        if not exists:
            await conn.execute(f'CREATE DATABASE "{db_name}"')
            print(f"✅ Database '{db_name}' created successfully!")
        else:
            print(f"ℹ️ Database '{db_name}' already exists.")
            
        await conn.close()
    except Exception as e:
        print(f"❌ Error creating database: {e}")

if __name__ == "__main__":
    asyncio.run(create_db())
