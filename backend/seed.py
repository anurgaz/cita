#!/usr/bin/env python3
"""
CLI tool to seed demo data

Usage:
    python seed.py [business_slug]

Examples:
    python seed.py                    # Uses default slug "7017017001"
    python seed.py my-custom-slug     # Uses custom slug
"""

import sys
import asyncio
import os

# Add backend directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from scripts.seed_demo_data import DemoDataSeeder
from app.db.session import AsyncSessionLocal


async def main():
    business_slug = sys.argv[1] if len(sys.argv) > 1 else "7017017001"

    print(f"🌱 Starting seed process for business: {business_slug}")
    print("-" * 60)

    async with AsyncSessionLocal() as session:
        seeder = DemoDataSeeder(session, business_slug=business_slug)
        try:
            result = await seeder.run()
            print(f"\n{result['message']}")
            return 0
        except ValueError as e:
            print(f"\n❌ Error: {e}")
            return 1
        except Exception as e:
            print(f"\n❌ Unexpected error: {e}")
            import traceback
            traceback.print_exc()
            return 1


if __name__ == "__main__":
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
