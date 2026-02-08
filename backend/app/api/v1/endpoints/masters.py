from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.db.session import get_db
from app.models.catalog import Master, Service
from app.schemas.master import Master as MasterSchema, MasterCreate, MasterUpdate
from app.models.auth import User
# Reuse dependency (should be in deps.py normally, but for speed importing from services or duplicating effectively)
# To avoid circular imports if I import from services, I will duplicate the simple dep here or create `app/api/deps.py` finally.
# DECISION: Create `app/api/deps.py` first to be clean.
from app.api import deps 

router = APIRouter()

@router.get("/", response_model=List[MasterSchema])
async def read_masters(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100
) -> Any:
    """
    Retrieve masters.
    """
    if not current_user.business_id:
        return []

    # Use selectinload to fetch services relation
    query = select(Master).options(selectinload(Master.services)).where(Master.business_id == current_user.business_id).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/", response_model=MasterSchema)
async def create_master(
    *,
    db: AsyncSession = Depends(get_db),
    master_in: MasterCreate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    if not current_user.business_id:
         raise HTTPException(status_code=400, detail="User has no business assigned")

    master = Master(
        name=master_in.name,
        business_id=current_user.business_id
    )
    
    if master_in.service_ids:
        # Fetch services
        stmt = select(Service).where(Service.id.in_(master_in.service_ids), Service.business_id == current_user.business_id)
        result = await db.execute(stmt)
        services = result.scalars().all()
        # master.services.extend(services) # This requires async handling of relationship often
        # Better:
        master.services = list(services)

    db.add(master)
    await db.commit()
    await db.refresh(master, attribute_names=["services"]) # Refresh relationship
    return master

@router.put("/{id}", response_model=MasterSchema)
async def update_master(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    master_in: MasterUpdate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    result = await db.execute(select(Master).options(selectinload(Master.services)).where(Master.id == id, Master.business_id == current_user.business_id))
    master = result.scalars().first()
    if not master:
        raise HTTPException(status_code=404, detail="Master not found")
        
    master.name = master_in.name
    
    if master_in.service_ids is not None: # If list is provided (even empty)
         stmt = select(Service).where(Service.id.in_(master_in.service_ids), Service.business_id == current_user.business_id)
         services_res = await db.execute(stmt)
         services = services_res.scalars().all()
         master.services = list(services) # Replace

    db.add(master)
    await db.commit()
    await db.refresh(master, attribute_names=["services"])
    return master

@router.delete("/{id}")
async def delete_master(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    result = await db.execute(select(Master).options(selectinload(Master.services)).where(Master.id == id, Master.business_id == current_user.business_id))
    master = result.scalars().first()
    if not master:
        raise HTTPException(status_code=404, detail="Master not found")
        
    await db.delete(master)
    await db.commit()
    return {"id": master.id, "message": "Master deleted"}
