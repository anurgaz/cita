from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.models.catalog import Service
from app.schemas.service import Service as ServiceSchema, ServiceCreate, ServiceUpdate
from app.api import deps
from app.models.auth import User

router = APIRouter()

@router.get("/", response_model=List[ServiceSchema])
async def read_services(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100
) -> Any:
    """
    Retrieve services for the current user's business.
    """
    if not current_user.business_id:
        return []
        
    query = select(Service).where(Service.business_id == current_user.business_id).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/", response_model=ServiceSchema)
async def create_service(
    *,
    db: AsyncSession = Depends(get_db),
    service_in: ServiceCreate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Create new service.
    """
    if not current_user.business_id:
         raise HTTPException(status_code=400, detail="User has no business assigned")

    service = Service(
        **service_in.model_dump(),
        business_id=current_user.business_id
    )
    db.add(service)
    await db.commit()
    await db.refresh(service)
    return service

@router.put("/{id}", response_model=ServiceSchema)
async def update_service(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    service_in: ServiceUpdate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Update a service.
    """
    result = await db.execute(select(Service).where(Service.id == id, Service.business_id == current_user.business_id))
    service = result.scalars().first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
        
    update_data = service_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(service, field, value)
        
    db.add(service)
    await db.commit()
    await db.refresh(service)
    return service

@router.delete("/{id}")
async def delete_service(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Delete a service.
    """
    result = await db.execute(select(Service).where(Service.id == id, Service.business_id == current_user.business_id))
    service = result.scalars().first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
        
    await db.delete(service)
    await db.commit()
    return {"id": service.id, "message": "Service deleted"}
