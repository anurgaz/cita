import logging
import httpx
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from app.core.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)

TWOGIS_GEOCODE_URL = 'https://catalog.api.2gis.com/3.0/items/geocode'
TWOGIS_SUGGEST_URL = 'https://catalog.api.2gis.com/3.0/suggests'
DEFAULT_TWOGIS_API_KEY = "735f4a57-82a6-4eed-bad2-28e8b0f2b89d"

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

def _get_twogis_api_key() -> str:
    # Keep integration working if env var is accidentally set to an empty string.
    return (settings.TWOGIS_API_KEY or "").strip() or DEFAULT_TWOGIS_API_KEY

def _ensure_twogis_ok(data: dict, operation: str) -> None:
    # 2GIS can respond with HTTP 200 and an application-level error in "meta.code".
    meta = data.get("meta", {})
    if not isinstance(meta, dict):
        return

    code = meta.get("code")
    if code in (None, 200):
        return

    description = meta.get("error") or meta.get("message") or "unknown error"
    logger.error("2GIS %s error: code=%s, detail=%s", operation, code, description)
    raise HTTPException(status_code=502, detail=f"{operation} service unavailable")

@router.get("/cities", response_model=LocationsResponse)
async def search_cities(q: str = Query(..., min_length=1, max_length=100)):
    """
    Search for cities using 2GIS Geocode API.
    """
    api_key = _get_twogis_api_key()
    params = {
        "key": api_key,
        "q": q,
        "fields": "items.point",
        "locale": "ru_KZ",
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(TWOGIS_GEOCODE_URL, params=params)
            response.raise_for_status()
            data = response.json()
            _ensure_twogis_ok(data, "City search")
        except httpx.HTTPError as e:
            logger.error("2GIS City search HTTP error: %s", e)
            raise HTTPException(status_code=502, detail="City search service unavailable")

    raw_items = data.get("result", {}).get("items", [])

    cities = []
    seen = set()
    for item in raw_items:
        # Filter for adm_div city/settlement
        subtype = item.get("subtype")
        is_city = item.get("type") == "adm_div" and subtype in ["city", "settlement"]
        if not is_city:
            continue

        point = item.get("point") or item.get("geometry", {}).get("centroid", {})
        lat = point.get("lat")
        lon = point.get("lon")
        if lat is None or lon is None:
            continue

        full_name = item.get("full_name") or item.get("name") or ""
        dedupe_key = full_name.lower().strip()
        if not full_name or dedupe_key in seen:
            continue

        seen.add(dedupe_key)
        cities.append(CityItem(
            name=item.get("name", ""),
            fullName=full_name,
            lat=lat,
            lon=lon
        ))

    # Fallback for provider-side schema differences: still return best matches
    # when strict city/settlement filtering yields no data.
    if not cities:
        for item in raw_items:
            point = item.get("point") or item.get("geometry", {}).get("centroid", {})
            lat = point.get("lat")
            lon = point.get("lon")
            if lat is None or lon is None:
                continue

            full_name = item.get("full_name") or item.get("name") or ""
            dedupe_key = full_name.lower().strip()
            if not full_name or dedupe_key in seen:
                continue

            seen.add(dedupe_key)
            cities.append(CityItem(
                name=item.get("name", ""),
                fullName=full_name,
                lat=lat,
                lon=lon
            ))
            if len(cities) >= 10:
                break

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
    api_key = _get_twogis_api_key()
    params = {
        "key": api_key,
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
            _ensure_twogis_ok(data, "Address search")
        except httpx.HTTPError as e:
            logger.error("2GIS Address search HTTP error: %s", e)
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
