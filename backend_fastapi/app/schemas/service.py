from pydantic import BaseModel
from typing import Optional, List

# Service Schemas
class ServiceBase(BaseModel):
    name: str
    description: Optional[str] = None
    duration: int
    price: float
    category_id: Optional[str] = None

class ServiceCreate(ServiceBase):
    pass

class ServiceUpdate(ServiceBase):
    pass

class Service(ServiceBase):
    id: str
    business_id: str
    
    class Config:
        from_attributes = True


