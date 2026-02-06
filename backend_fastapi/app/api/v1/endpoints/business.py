from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.models.auth import Business, User
from app.schemas.business import Business as BusinessSchema, BusinessUpdate
from app.api import deps

router = APIRouter()

@router.get("/", response_model=BusinessSchema)
async def get_my_business(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Get current user's business.
    """
    if not current_user.business_id:
        raise HTTPException(status_code=404, detail="Business not found")

    result = await db.execute(select(Business).where(Business.id == current_user.business_id))
    business = result.scalars().first()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
        
    return business

@router.put("/", response_model=BusinessSchema)
async def update_my_business(
    *,
    db: AsyncSession = Depends(get_db),
    business_in: BusinessUpdate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Update current user's business.
    """
    if not current_user.business_id:
        raise HTTPException(status_code=404, detail="Business not found")

    result = await db.execute(select(Business).where(Business.id == current_user.business_id))
    business = result.scalars().first()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
        
    update_data = business_in.model_dump(exclude_unset=True)
    
    # Check if slug is changing and unique
    if "slug" in update_data and update_data["slug"] != business.slug:
        stmt = select(Business).where(Business.slug == update_data["slug"])
        existing = await db.execute(stmt)
        if existing.scalars().first():
             raise HTTPException(status_code=400, detail="Slug already taken")
    
    for field, value in update_data.items():
        setattr(business, field, value)
        
    db.add(business)
    await db.commit()
    await db.refresh(business)
    return business
