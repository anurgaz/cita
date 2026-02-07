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
    raise HTTPException(status_code=502, detail=f"2GIS API Error: {code} - {description}")

@router.get("/cities", response_model=LocationsResponse)
async def search_cities(q: str = Query(..., min_length=1, max_length=100)):
    """
    Search for cities using 2GIS Geocode API.
    """
    api_key = _get_twogis_api_key()
    params = {
        "key": api_key,
        "q": q,
        "type": "adm_div.city,adm_div.settlement",
        "fields": "items.point,items.adm_div",
        "locale": "ru_KZ",
    }
    
    async with httpx.AsyncClient() as client:
        try:
            # Use SUGGEST API to allow partial matches (e.g. "Alm" -> "Almaty")
            # Geocode API does not support partial matches well.
            params = {
                "key": settings.TWOGIS_API_KEY,
                "q": q,
                "locale": "ru_KZ",
                "fields": "items.point,items.adm_div",
                # "type": "adm_div.city,adm_div.settlement" # NOT SUPPORTED in Suggests API or strictly filters too much
            }
            
            logger.info(f"2GIS City Request: URL={TWOGIS_SUGGEST_URL} Params={params}")
            response = await client.get(TWOGIS_SUGGEST_URL, params=params)
            response.raise_for_status()
            data = response.json()
            # Log the raw response size/structure for debugging
            logger.info(f"2GIS Response Status: {response.status_code}")
            items_count = len(data.get("result", {}).get("items", []))
            logger.info(f"2GIS Raw Items Count: {items_count}")
            
            _ensure_twogis_ok(data, "City search")
        except httpx.HTTPError as e:
            logger.error("2GIS City search HTTP error: %s", e)
            raise HTTPException(status_code=502, detail=f"2GIS Connection Error: {str(e)}")
        except Exception as e:
            # If we caught the above HTTPException, re-raise it
            if isinstance(e, HTTPException):
                raise e
            logger.error(f"2GIS City search unexpected error: {e}")
            import traceback
            raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")

    raw_items = data.get("result", {}).get("items", [])

    cities = []
    seen = set()
    for item in raw_items:
        # Check if item is in Kazakhstan (country_id=4)
        adm_divs = item.get("adm_div", [])
        is_kz = False
        for div in adm_divs:
            if div.get("type") == "country" and str(div.get("id")) == "4":
                is_kz = True
                break
        
        if not is_kz:
            # logger.info(f"Skipping {item.get('name')} - Not KZ")
            continue

        # Filter: Only accept adm_div types (exclude branches, streets, buildings)
        # We also ideally want subtype to be city or settlement, or region if it looks like a city?
        # Let's rely on type=adm_div first.
        item_type = item.get("type")
        item_subtype = item.get("subtype")
        
        if item_type != "adm_div":
             # logger.info(f"Skipping {item.get('name')} - Type {item_type} != adm_div")
             continue
        
        # Optional: Filter out 'region' or 'district_area' if we only want cities?
        # But 'Almaty' comes as subtype='city'. 'Astana' -> 'city'.
        # 'Kaskelen' -> 'city'. 
        # 'Karagandy region' -> 'region'. We probably want to skip regions?
        # Let's exclude regions to avoid "Almaty region" showing up as a city.
        if item_subtype in ("region", "country"):
             # logger.info(f"Skipping {item.get('name')} - Subtype {item_subtype}")
             continue
             
        # Suggest API might return point in 'point' field
        point = item.get("point")
        if not point:
             # Try to search for geometry/centroid if point is missing, or skip
             # logger.info(f"Skipping {item.get('name')} - No point")
             continue
             
        lat = point.get("lat")
        lon = point.get("lon")
        if lat is None or lon is None:
            continue

        full_name = item.get("full_name") or item.get("name") or ""
        dedupe_key = full_name.lower().strip()
        
        # Filter out Countries or large regions if possible? 
        # For now, accept what 2GIS suggests for "adm_div" matches.
        
        if not full_name or dedupe_key in seen:
            continue

        seen.add(dedupe_key)
        cities.append(CityItem(
            name=item.get("name", ""),
            fullName=full_name,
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
    api_key = _get_twogis_api_key()
    params = {
        "key": api_key,
        "q": q,
        "suggest_type": "address",
        "locale": "ru_KZ",
        "sort_point": f"{lon},{lat}", # 2GIS expects lon,lat
        "fields": "items.point,items.adm_div",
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
        # Check if item is in Kazakhstan (country_id=4)
        adm_divs = item.get("adm_div", [])
        is_kz = False
        for div in adm_divs:
            if div.get("type") == "country" and str(div.get("id")) == "4":
                is_kz = True
                break
        
        if not is_kz:
            continue

        if item.get("type") in ["building", "street"]:
            point = item.get("point", {})
            addresses.append(AddressItem(
                address=item.get("full_name") or item.get("address_name") or item.get("name") or "",
                lat=point.get("lat"),
                lon=point.get("lon")
            ))
            
    return AddressResponse(addresses=addresses)
