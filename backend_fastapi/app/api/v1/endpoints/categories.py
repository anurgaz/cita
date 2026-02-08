from typing import List, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.models.catalog import Category
from app.schemas.category import Category as CategorySchema, CategoryCreate, CategoryUpdate
from app.api import deps
from app.models.auth import User

router = APIRouter()

@router.get("/", response_model=List[CategorySchema])
async def read_categories(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user),
    skip: int = 0,
    limit: int = 100
) -> Any:
    """
    Retrieve categories for the current user's business.
    """
    if not current_user.business_id:
        return []

    query = select(Category).where(Category.business_id == current_user.business_id).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/", response_model=CategorySchema)
async def create_category(
    *,
    db: AsyncSession = Depends(get_db),
    category_in: CategoryCreate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Create new category.
    """
    if not current_user.business_id:
         raise HTTPException(status_code=400, detail="User has no business assigned")

    category = Category(
        name=category_in.name,
        business_id=current_user.business_id
    )
    db.add(category)
    await db.commit()
    await db.refresh(category)
    return category

@router.put("/{id}", response_model=CategorySchema)
async def update_category(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    category_in: CategoryUpdate,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Update a category.
    """
    result = await db.execute(select(Category).where(Category.id == id, Category.business_id == current_user.business_id))
    category = result.scalars().first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
        
    category.name = category_in.name
    
    db.add(category)
    await db.commit()
    await db.refresh(category)
    return category

@router.delete("/{id}")
async def delete_category(
    *,
    db: AsyncSession = Depends(get_db),
    id: str,
    current_user: User = Depends(deps.get_current_user)
) -> Any:
    """
    Delete a category.
    """
    result = await db.execute(select(Category).where(Category.id == id, Category.business_id == current_user.business_id))
    category = result.scalars().first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
        
    await db.delete(category)
    await db.commit()
    return {"id": category.id, "message": "Category deleted"}
