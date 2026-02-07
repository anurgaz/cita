import { Router } from 'express';
import { z } from 'zod';

const router = Router();

const TWOGIS_API_KEY = '735f4a57-82a6-4eed-bad2-28e8b0f2b89d';
const TWOGIS_GEOCODE_URL = 'https://catalog.api.2gis.com/3.0/items/geocode';
const TWOGIS_SUGGEST_URL = 'https://catalog.api.2gis.com/3.0/suggests';

const citiesSearchSchema = z.object({
    q: z.string().min(1).max(100),
});

const addressSearchSchema = z.object({
    q: z.string().min(1).max(200),
    lat: z.string(),
    lon: z.string(),
});

interface AdmDiv {
    id: string;
    name: string;
    type: string;
}

interface GeocodeCityItem {
    name?: string;
    full_name?: string;
    type?: string;
    subtype?: string;
    point?: {
        lat: number;
        lon: number;
    };
    adm_div?: AdmDiv[];
}

interface GeocodeResponse {
    result?: {
        items?: GeocodeCityItem[];
    };
}

interface SuggestItem {
    full_name?: string;
    address_name?: string;
    name?: string;
    type?: string;
    subtype?: string;
    point?: {
        lat: number;
        lon: number;
    };
    adm_div?: AdmDiv[];
}

interface SuggestResponse {
    result?: {
        items?: SuggestItem[];
    };
}

// GET /api/location/cities?q=...
// Search for cities using 2GIS Geocode API (returns coordinates)
router.get('/cities', async (req, res) => {
    try {
        const { q } = citiesSearchSchema.parse(req.query);

        // Use Geocode API to get cities with coordinates
        // Use Suggest API (instead of Geocode) to allow partial matches
        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            // type: 'adm_div.city,adm_div.settlement', // Removed as Suggest API doesn't support this
            fields: 'items.point,items.adm_div',
            locale: 'ru_KZ',
        });

        console.log('[2GIS Cities] Request:', `${TWOGIS_SUGGEST_URL}?q=${q}`);

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[2GIS Cities] Error:', response.status, errorText);
            return res.status(502).json({ error: 'City search service unavailable' });
        }

        const data: SuggestResponse = await response.json();
        console.log('[2GIS Cities] Response items:', data.result?.items?.length || 0);

        // Filter for cities/settlements and map to response format
        const cities = (data.result?.items || [])
            .filter(item => {
                // Check if item is in Kazakhstan (country_id=4)
                const isKz = (item.adm_div || []).some(div => div.type === 'country' && div.id === '4');
                if (!isKz) return false;

                // Filter by type: adm_div only
                if (item.type !== 'adm_div') return false;

                // Optional: Filter out regions/countries if they appear as main items
                // We want cities or settlements.
                // data.result.items[i].subtype could be 'city', 'settlement', 'region', 'district_area'
                // We exclude regions and countries from the dropdown
                if (item.subtype === 'region' || item.subtype === 'country') return false;

                return true;
            })
            .map((item) => ({
                name: item.name || '',
                fullName: item.full_name || item.name || '',
                lat: item.point?.lat || null,
                lon: item.point?.lon || null,
            }))
            .filter(c => c.name && c.lat && c.lon); // Only cities with coordinates

        console.log('[2GIS Cities] Filtered cities:', cities.length, cities.map(c => `${c.name} (${c.lat},${c.lon})`));

        res.json({ cities });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid query parameter' });
        }
        console.error('[2GIS Cities] Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/location/addresses?q=...&lat=...&lon=...
// Search for addresses using 2GIS Suggest API with sort_point
router.get('/addresses', async (req, res) => {
    try {
        const { q, lat, lon } = addressSearchSchema.parse(req.query);

        // Use Suggest API with address type and sort_point (lon,lat format)
        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            suggest_type: 'address',
            locale: 'ru_KZ',
            sort_point: `${lon},${lat}`, // 2GIS format: lon,lat
            fields: 'items.point,items.adm_div',
        });

        console.log('[2GIS Addresses] Request:', `${TWOGIS_SUGGEST_URL}?q=${q}&suggest_type=address&sort_point=${lon},${lat}`);

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[2GIS Addresses] Error:', response.status, errorText);
            return res.status(502).json({ error: 'Address search service unavailable' });
        }

        const data: SuggestResponse = await response.json();
        console.log('[2GIS Addresses] Response items:', data.result?.items?.length || 0);

        // Use full_name for complete address with city
        const addresses = (data.result?.items || [])
            .filter(item => {
                // Check if item is in Kazakhstan (country_id=4)
                const isKz = (item.adm_div || []).some(div => div.type === 'country' && div.id === '4');
                if (!isKz) return false;

                return item.type === 'building' || item.type === 'street';
            })
            .map((item) => ({
                address: item.full_name || item.address_name || item.name || '',
                lat: item.point?.lat || null,
                lon: item.point?.lon || null,
            }))
            .filter(a => a.address);

        console.log('[2GIS Addresses] Addresses:', addresses.length, addresses.map(a => a.address).slice(0, 3));

        res.json({ addresses });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Missing required parameters: q, lat, lon' });
        }
        console.error('[2GIS Addresses] Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
