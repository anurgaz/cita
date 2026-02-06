from pydantic import BaseModel
from typing import Optional, List
from .service import Service

class MasterBase(BaseModel):
    name: str

class MasterCreate(MasterBase):
    service_ids: Optional[List[str]] = []

class MasterUpdate(MasterBase):
    service_ids: Optional[List[str]] = []

class Master(MasterBase):
    id: str
    business_id: str
    services: List[Service] = []

    class Config:
        from_attributes = True
