import httpx
from typing import Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from app.core.config import settings

router = APIRouter()

TWOGIS_GEOCODE_URL = 'https://catalog.api.2gis.com/3.0/items/geocode'
TWOGIS_SUGGEST_URL = 'https://catalog.api.2gis.com/3.0/suggests'

class CityItem(BaseModel):
    name: str
    fullName: str
    lat: float
    lon: float

class LocationsResponse(BaseModel):
    cities: List[CityItem]

class AddressItem(BaseModel):
    address: str
    lat: Optional[float]
    lon: Optional[float]

class AddressResponse(BaseModel):
    addresses: List[AddressItem]

@router.get("/cities", response_model=LocationsResponse)
async def search_cities(q: str = Query(..., min_length=1, max_length=100)):
    """
    Search for cities using 2GIS Geocode API.
    """
    params = {
        "key": settings.TWOGIS_API_KEY,
        "q": q,
        "type": "adm_div.city,adm_div.settlement",
        "fields": "items.point",
        "locale": "ru_KZ",
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(TWOGIS_GEOCODE_URL, params=params)
            response.raise_for_status()
            data = response.json()
        except httpx.HTTPError as e:
            print(f"2GIS Key: {settings.TWOGIS_API_KEY}")
            print(f"2GIS Error: {e}")
            raise HTTPException(status_code=502, detail="City search service unavailable")

    raw_items = data.get("result", {}).get("items", [])
    
    cities = []
    for item in raw_items:
        # Filter for adm_div city/settlement
        if item.get("type") == "adm_div" and item.get("subtype") in ["city", "settlement"]:
            point = item.get("point", {})
            lat = point.get("lat")
            lon = point.get("lon")
            
            if lat and lon:
                cities.append(CityItem(
                    name=item.get("name", ""),
                    fullName=item.get("full_name") or item.get("name", ""),
                    lat=lat,
                    lon=lon
                ))
    
    return LocationsResponse(cities=cities)

@router.get("/addresses", response_model=AddressResponse)
async def search_addresses(
    q: str = Query(..., min_length=1, max_length=200),
    lat: str = Query(...),
    lon: str = Query(...)
):
    """
    Search for addresses using 2GIS Suggest API, sorted by proximity to point.
    """
    params = {
        "key": settings.TWOGIS_API_KEY,
        "q": q,
        "suggest_type": "address",
        "locale": "ru_KZ",
        "sort_point": f"{lon},{lat}", # 2GIS expects lon,lat
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(TWOGIS_SUGGEST_URL, params=params)
            response.raise_for_status()
            data = response.json()
        except httpx.HTTPError as e:
             # Log error properly in real app
            raise HTTPException(status_code=502, detail="Address search service unavailable")
            
    raw_items = data.get("result", {}).get("items", [])
    
    addresses = []
    for item in raw_items:
        if item.get("type") in ["building", "street"]:
            point = item.get("point", {})
            addresses.append(AddressItem(
                address=item.get("full_name") or item.get("address_name") or item.get("name") or "",
                lat=point.get("lat"),
                lon=point.get("lon")
            ))
            
    return AddressResponse(addresses=addresses)
