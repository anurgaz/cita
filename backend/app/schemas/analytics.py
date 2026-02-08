from pydantic import BaseModel
from typing import List, Optional

class AnalyticsStats(BaseModel):
    revenue: float
    bookings_count: int
    clients_count: int
    average_check: float

class AnalyticsChartPoint(BaseModel):
    date: str
    amount: float

class AnalyticsResponse(BaseModel):
    period: str
    stats: AnalyticsStats
    chart: List[AnalyticsChartPoint]
