import asyncio
import json
import urllib.request
import urllib.parse
from urllib.error import HTTPError

# Hardcoded settings for debug
TWOGIS_API_KEY = "735f4a57-82a6-4eed-bad2-28e8b0f2b89d" # From location.routes.ts and config
TWOGIS_SUGGEST_URL = "https://catalog.api.2gis.com/3.0/suggests"

async def search_cities(q: str):
    print(f"\n--- Searching for: {q} ---")
    
    params = {
        "key": TWOGIS_API_KEY,
        "q": q,
        "locale": "ru_KZ",
        "fields": "items.point,items.adm_div",
    }
    
    query_string = urllib.parse.urlencode(params)
    url = f"{TWOGIS_SUGGEST_URL}?{query_string}"
    
    print(f"Requesting: {url}")
    import ssl
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE

    try:
        with urllib.request.urlopen(url, context=ctx) as response:
            if response.status != 200:
                print(f"Error: HTTP {response.status}")
                return
                
            data = json.loads(response.read().decode())
            
            items = data.get("result", {}).get("items", [])
            print(f"Raw items found: {len(items)}")
            
            cities = []
            for item in items:
                # 1. KZ Filter
                adm_divs = item.get("adm_div", [])
                is_kz = False
                for div in adm_divs:
                    if div.get("type") == "country" and str(div.get("id")) == "4":
                        is_kz = True
                        break
                
                if not is_kz:
                    print(f"Skipping '{item.get('name')}' (Not KZ)")
                    continue

                # 2. Type Filter (adm_div)
                item_type = item.get("type")
                item_subtype = item.get("subtype")
                
                if item_type != "adm_div":
                    print(f"Skipping '{item.get('name')}' (Type: {item_type}, Subtype: {item_subtype}) - Not adm_div")
                    continue
                
                # 3. Subtype Filter (exclude regions)
                if item_subtype in ("region", "country"):
                    print(f"Skipping '{item.get('name')}' (Subtype: {item_subtype}) - Region/Country")
                    continue

                # 4. Point check
                point = item.get("point")
                if not point:
                    print(f"Skipping '{item.get('name')}' - No point")
                    continue
                
                print(f"✅ MATCH: {item.get('name')} (Type: {item_type}, Subtype: {item_subtype})")
                cities.append(item)

            print(f"Final filtered cities: {len(cities)}")

    except Exception as e:
        print(f"Error: {e}")

async def main():
    await search_cities("Alm")
    await search_cities("Ast")
    # await search_cities("Karag")

if __name__ == "__main__":
    asyncio.run(main())
