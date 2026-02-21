from typing import Any
import asyncio
import clickhouse_connect
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from sqlalchemy import select
from app.models.auth import User, Business
from app.api import deps
from app.schemas.analytics import AnalyticsResponse, AnalyticsStats, AnalyticsChartPoint
from datetime import datetime, timedelta
from app.core.config import settings

router = APIRouter()

def get_clickhouse_client():
    return clickhouse_connect.get_client(
        host=settings.CLICKHOUSE_HOST,
        port=settings.CLICKHOUSE_PORT,
        username=settings.CLICKHOUSE_USER,
        password=settings.CLICKHOUSE_PASSWORD
    )

@router.get("/{slug}", response_model=AnalyticsResponse)
async def get_analytics(
    slug: str,
    period: str = Query("month", regex="^(week|month|year)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    # Verify access (user must own the business with `slug`)
    stmt = select(Business).where(Business.id == current_user.business_id)
    result = await db.execute(stmt)
    business = result.scalars().first()
    if not business or business.slug != slug:
        raise HTTPException(status_code=403, detail="Not authorized for this business")
    
    business_id = current_user.business_id
    
    # Calculate date range
    now = datetime.now()
    if period == "week":
        start_date = now - timedelta(days=7)
    elif period == "month":
        start_date = now - timedelta(days=30)
    elif period == "year":
        start_date = now - timedelta(days=365)
    else:
        start_date = now - timedelta(days=30)

    def fetch_clickhouse_analytics():
        client = get_clickhouse_client()
        
        # 1. Total Revenue & Count
        stats_query = """
            SELECT
                sum(price_snapshot) as revenue,
                count(id) as bookings_count
            FROM cita_pg.bookings
            WHERE business_id = {business_id:UUID}
              AND start_at >= {start_date:DateTime}
              AND status = 'confirmed'
        """
        stats_result = client.query(stats_query, parameters={
            "business_id": str(business_id),
            "start_date": start_date
        })
        
        revenue = float(stats_result.result_rows[0][0] or 0.0) if stats_result.result_rows else 0.0
        bookings_count = int(stats_result.result_rows[0][1] or 0) if stats_result.result_rows else 0
        average_check = (revenue / bookings_count) if bookings_count > 0 else 0.0

        # 2. Clients Count (Unique clients in period)
        clients_query = """
            SELECT count(DISTINCT client_id)
            FROM cita_pg.bookings
            WHERE business_id = {business_id:UUID}
              AND start_at >= {start_date:DateTime}
        """
        clients_result = client.query(clients_query, parameters={
            "business_id": str(business_id),
            "start_date": start_date
        })
        clients_count = int(clients_result.result_rows[0][0] or 0) if clients_result.result_rows else 0

        # 3. Chart Data (Group by date)
        chart_query = """
            SELECT
                formatDateTime(start_at, '%Y-%m-%d') as dt,
                sum(price_snapshot) as daily_revenue
            FROM cita_pg.bookings
            WHERE business_id = {business_id:UUID}
              AND start_at >= {start_date:DateTime}
              AND status = 'confirmed'
            GROUP BY dt
            ORDER BY dt
        """
        chart_result = client.query(chart_query, parameters={
            "business_id": str(business_id),
            "start_date": start_date
        })
        
        chart_points = [
            AnalyticsChartPoint(date=row[0], amount=float(row[1] or 0.0))
            for row in chart_result.result_rows
        ]
        
        return revenue, bookings_count, average_check, clients_count, chart_points

    try:
        revenue, bookings_count, average_check, clients_count, chart_points = await asyncio.to_thread(fetch_clickhouse_analytics)
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"ClickHouse Analytics Error: {e}")
        # Fallback to zeroes if ClickHouse analytics fails
        revenue, bookings_count, average_check, clients_count, chart_points = 0.0, 0, 0.0, 0, []

    return AnalyticsResponse(
        period=period,
        stats=AnalyticsStats(
            revenue=revenue,
            bookings_count=bookings_count,
            clients_count=clients_count,
            average_check=average_check
        ),
        chart=chart_points
    )
