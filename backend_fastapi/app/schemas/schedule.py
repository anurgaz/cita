from pydantic import BaseModel, Field
from typing import Optional, List

class ScheduleBase(BaseModel):
    dayOfWeek: int = Field(alias="day_of_week")
    startTime: str = Field(alias="start_time")
    endTime: str = Field(alias="end_time")
    isActive: bool = Field(alias="is_active")
    breakStartTime: Optional[str] = Field(default=None, alias="break_start_time")
    breakEndTime: Optional[str] = Field(default=None, alias="break_end_time")
    
    # CamelCase mapping via aliases or Config
    class Config:
        populate_by_name = True

class ScheduleCreate(ScheduleBase):
    pass

class ScheduleUpdate(ScheduleBase):
    pass

class Schedule(ScheduleBase):
    id: str
    business_id: str
    master_id: Optional[str] = None

    class Config:
        from_attributes = True

class ScheduleBatchUpdate(BaseModel):
    master_id: Optional[str] = None
    schedules: List[ScheduleBase]
