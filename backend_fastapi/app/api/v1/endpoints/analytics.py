from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.db.session import get_db
from app.models.auth import User
from app.models.catalog import Booking
from app.api import deps
from app.schemas.analytics import AnalyticsResponse, AnalyticsStats, AnalyticsChartPoint
from datetime import datetime, timedelta

router = APIRouter()

@router.get("/{slug}", response_model=AnalyticsResponse)
async def get_analytics(
    slug: str,
    period: str = Query("month", regex="^(week|month|year)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    # Verify access (user must own the business with `slug`)
    if not current_user.business or current_user.business.slug != slug:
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

    # 1. Total Revenue & Count
    # PostgreSQL specific or generic SQL
    # select sum(price_snapshot), count(*) from bookings ...
    
    stmt = select(
        func.sum(Booking.price_snapshot),
        func.count(Booking.id)
    ).where(
        Booking.business_id == business_id,
        Booking.start_at >= start_date,
        Booking.status == "confirmed" # Only confirmed bookings count towards revenue
    )
    
    result = await db.execute(stmt)
    revenue_opt, count_opt = result.first()
    
    revenue = revenue_opt or 0.0
    bookings_count = count_opt or 0
    average_check = (revenue / bookings_count) if bookings_count > 0 else 0.0

    # 2. Clients Count (Unique clients in period)
    stmt_clients = select(func.count(func.distinct(Booking.client_id))).where(
         Booking.business_id == business_id,
        Booking.start_at >= start_date
    )
    result_clients = await db.execute(stmt_clients)
    clients_count = result_clients.scalar() or 0

    # 3. Chart Data (Group by date)
    # Simple grouping by day
    # SQLAlchemy doesn't transparently support database specific 'date_trunc' easily cross-db without compilation
    # But we assume Postgres here based on logs.
    
    # Simplified approach: Fetch data and aggregate in python if volume is low, 
    # OR use strict SQL. Let's use Python aggregation for MVP safety/simplicity unless performance is key.
    
    stmt_chart = select(Booking.start_at, Booking.price_snapshot).where(
        Booking.business_id == business_id,
        Booking.start_at >= start_date,
        Booking.status == "confirmed"
    ).order_by(Booking.start_at)
    
    result_chart = await db.execute(stmt_chart)
    rows = result_chart.all()
    
    # Aggregate
    chart_data_map = {}
    for row in rows:
        booking_dt, price = row
        date_str = booking_dt.date().isoformat() # YYYY-MM-DD
        chart_data_map[date_str] = chart_data_map.get(date_str, 0) + (price or 0)
        
    chart_points = [
        AnalyticsChartPoint(date=k, amount=v) 
        for k, v in sorted(chart_data_map.items())
    ]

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
