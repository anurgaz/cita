import asyncio
import asyncpg
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text
import sys
import os

# Add parent directory to path to import app modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings
from app.models import Business, Service, Master, Category, Booking, User, Client, Schedule

# Legacy Table Names (Prisma defaults)
# Assuming Prisma created tables as "Business", "Service" etc. (Quoted)

async def migrate():
    print("🚀 Starting Migration V1 -> V2...")
    
    # 1. Connect to DB (Raw for Legacy Reading)
    # Parse DB URL from settings
    db_url = settings.DATABASE_URL
    # Extract DSN for asyncpg
    dsn = db_url.replace("postgresql+asyncpg://", "postgres://")
    
    conn = await asyncpg.connect(dsn)
    print("✅ Connected to DB (Raw)")

    # 2. Connect to DB (SQLAlchemy for V2 Writing)
    engine = create_async_engine(settings.DATABASE_URL)
    AsyncSessionLocal = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    
    async with AsyncSessionLocal() as session:
        print("✅ Connected to DB (Session)")

        # --- BUSINESS ---
        print("Migrating Businesses...")
        try:
            rows = await conn.fetch('SELECT * FROM "Business"')
        except Exception:
            try:
                # Try lowercase if User was on Linux/different PG config
                rows = await conn.fetch('SELECT * FROM business')
            except Exception as e:
                print(f"❌ Failed to fetch Business table: {e}")
                rows = []

        for r in rows:
            # Check if exists
            exists = await session.get(Business, r['id'])
            if not exists:
                b = Business(
                    id=r['id'],
                    slug=r['slug'],
                    name=r['name'],
                    description=r['description'],
                    phone=r['phone'],
                    email=r['email'],
                    address=r['address'],
                    telegram_chat_id=r['telegramChatId'],
                    # createdAt handles itself or we map it? Better map to preserve history
                    # created_at=r['createdAt'] # If we added this to model constructor
                )
                session.add(b)
        await session.commit()
        print(f"  - Processed {len(rows)} businesses")

        # --- ADMINS -> USERS ---
        print("Migrating Admins -> Users...")
        rows = await conn.fetch('SELECT * FROM "Admin"')
        for r in rows:
            exists = await session.get(User, r['id'])
            if not exists:
                u = User(
                    id=r['id'],
                    email=r['email'],
                    password_hash=r['password'],
                    full_name=r['name'],
                    business_id=r['businessId'],
                    role="ADMIN"
                )
                session.add(u)
        await session.commit()
        print(f"  - Processed {len(rows)} admins")

        # --- CATEGORIES ---
        print("Migrating Categories...")
        rows = await conn.fetch('SELECT * FROM "Category"')
        for r in rows:
             exists = await session.get(Category, r['id'])
             if not exists:
                 c = Category(
                     id=r['id'],
                     name=r['name'],
                     business_id=r['businessId']
                 )
                 session.add(c)
        await session.commit()
        print(f"  - Processed {len(rows)} categories")

        # --- SERVICES ---
        print("Migrating Services...")
        rows = await conn.fetch('SELECT * FROM "Service"')
        for r in rows:
            exists = await session.get(Service, r['id'])
            if not exists:
                s = Service(
                    id=r['id'],
                    name=r['name'],
                    duration=r['duration'],
                    price=r['price'],
                    description=r['description'],
                    business_id=r['businessId'],
                    category_id=r['categoryId']
                )
                session.add(s)
        await session.commit()
        print(f"  - Processed {len(rows)} services")

        # --- MASTERS ---
        print("Migrating Masters...")
        rows = await conn.fetch('SELECT * FROM "Master"')
        for r in rows:
             exists = await session.get(Master, r['id'])
             if not exists:
                 m = Master(
                     id=r['id'],
                     name=r['name'],
                     business_id=r['businessId']
                 )
                 session.add(m)
        await session.commit()
        print(f"  - Processed {len(rows)} masters")

        # --- MASTER SERVICES (M2M) ---
        print("Migrating Master-Service Relations...")
        try:
            # Check for standard Prisma Implicit Relation table
            # Usually "_MasterServices" with columns "A" and "B"
            rows = await conn.fetch('SELECT * FROM "_MasterServices"')
            
            for r in rows:
                # In Prisma: A is Master ID (alphabetically first if names differ? No, Master comes before Service)
                # Actually, Prisma sorts models alphabetically. 
                # M(aster) < S(ervice). So A = Master, B = Service.
                stmt = text("INSERT INTO master_services_association (master_id, service_id) VALUES (:m, :s) ON CONFLICT DO NOTHING")
                await session.execute(stmt, {"m": r["A"], "s": r["B"]})
            await session.commit()
            print(f"  - Processed {len(rows)} relations")
        except Exception as e:
            print(f"  ⚠️ Could not migrate Master-Services (Table _MasterServices might not exist): {e}")

        # --- SCHEDULES ---
        print("Migrating Schedules...")
        rows = await conn.fetch('SELECT * FROM "Schedule"')
        for r in rows:
             exists = await session.get(Schedule, r['id'])
             if not exists:
                 s = Schedule(
                     id=r['id'],
                     day_of_week=r['dayOfWeek'],
                     start_time=r['startTime'],
                     end_time=r['endTime'],
                     break_start_time=r['breakStartTime'],
                     break_end_time=r['breakEndTime'],
                     is_active=r['isActive'],
                     business_id=r['businessId'],
                     master_id=r['masterId']
                 )
                 session.add(s)
        await session.commit()
        print(f"  - Processed {len(rows)} schedules")

        # --- BOOKINGS -> CLIENTS & BOOKINGS ---
        print("Migrating Bookings...")
        rows = await conn.fetch('SELECT * FROM "Booking"')
        for r in rows:
            # 1. Create/Get Client
            res = await session.execute(text("SELECT id FROM clients WHERE phone = :p AND business_id = :b"), {"p": r['phone'], "b": r['businessId']})
            client_id = res.scalars().first()
            
            if not client_id:
                new_client = Client(
                    phone=r['phone'],
                    first_name=r['firstName'],
                    # notes=r['notes'], 
                    business_id=r['businessId']
                )
                session.add(new_client)
                await session.flush() # get ID
                client_id = new_client.id
            
            # 2. Create Booking
            exists = await session.get(Booking, r['id'])
            if not exists:
                # Combine Date (datetime) + Time (str)
                d = r['date'] # datetime
                t_str = r['time']
                h, m = map(int, t_str.split(':'))
                start_at = d.replace(hour=h, minute=m)
                
                # Fetch service duration
                svc = await session.get(Service, r['serviceId'])
                duration = svc.duration if svc else 30
                end_at = start_at + datetime.timedelta(minutes=duration)
                
                b = Booking(
                    id=r['id'],
                    start_at=start_at,
                    end_at=end_at,
                    status=r['status'],
                    price_snapshot=0,
                    notes=r['notes'],
                    business_id=r['businessId'],
                    service_id=r['serviceId'],
                    master_id=r['masterId'],
                    client_id=client_id
                )
                session.add(b)
        await session.commit()
        print(f"  - Processed {len(rows)} bookings")

    await conn.close()
    await engine.dispose()
    print("✨ Migration Complete!")

if __name__ == "__main__":
    import datetime
    asyncio.run(migrate())
