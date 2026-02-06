import asyncio
import asyncpg
import sys
import os

# Add parent dir to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings

async def list_dbs():
    # Connect to default 'postgres' database to list others
    # user is likely system user 'anuarnurgazyev'
    # Try connecting to 'postgres' db first, if that fails, try 'template1'
    user = settings.DATABASE_URL.split("://")[1].split("@")[0] # extract user from config
    host = "localhost"
    port = "5432"
    
    print(f"🕵️‍♀️ Attempting to list databases for user: {user}")

    for maintenance_db in ["postgres", "template1"]:
        try:
            print(f"Connecting to '{maintenance_db}'...")
            conn = await asyncpg.connect(user=user, database=maintenance_db, host=host, port=port)
            rows = await conn.fetch("SELECT datname FROM pg_database WHERE datistemplate = false;")
            print("\n✅ Available Databases:")
            dbs = [r['datname'] for r in rows]
            for db_name in dbs:
                print(f" - {db_name}")
            
            await conn.close()

            # Now inspect each DB
            print("\n🔎 Inspecting Tables:")
            for db_name in dbs:
                try:
                    conn_db = await asyncpg.connect(user=user, database=db_name, host=host, port=port)
                    tables = await conn_db.fetch("""
                        SELECT table_name 
                        FROM information_schema.tables 
                        WHERE table_schema = 'public'
                    """)
                    t_names = [t['table_name'] for t in tables]
                    print(f"   📂 Database '{db_name}': {t_names}")
                    await conn_db.close()
                except Exception as e:
                    print(f"   ⚠️ Could not inspect '{db_name}': {e}")

            return
        except Exception as e:
            print(f"❌ Failed to connect to '{maintenance_db}': {e}")

if __name__ == "__main__":
    asyncio.run(list_dbs())
