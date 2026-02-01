import { Router } from 'express';
import { z } from 'zod';

const router = Router();

const TWOGIS_API_KEY = '735f4a57-82a6-4eed-bad2-28e8b0f2b89d';
const TWOGIS_SUGGEST_URL = 'https://catalog.api.2gis.com/3.0/suggests';

// Kazakhstan region_id in 2GIS
const KAZAKHSTAN_REGION_ID = 69;

const citiesSearchSchema = z.object({
    q: z.string().min(1).max(100),
});

const addressSearchSchema = z.object({
    q: z.string().min(1).max(200),
    city_id: z.string().optional(),
    lat: z.string().optional(),
    lon: z.string().optional(),
});

interface TwoGisSuggestion {
    id?: string;
    name?: string;
    full_name?: string;
    address_name?: string;
    type?: string;
    point?: {
        lat: number;
        lon: number;
    };
}

interface TwoGisResponse {
    result?: {
        items?: TwoGisSuggestion[];
    };
}

// GET /api/location/cities?q=...
// Search for cities in Kazakhstan
router.get('/cities', async (req, res) => {
    try {
        const { q } = citiesSearchSchema.parse(req.query);

        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            region_id: String(KAZAKHSTAN_REGION_ID),
            type: 'adm_div.city,adm_div.settlement',
            locale: 'ru_KZ',
            fields: 'items.point',
            page_size: '7',
        });

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            console.error('2GIS cities API error:', response.status, await response.text());
            return res.status(502).json({ error: 'City search service unavailable' });
        }

        const data: TwoGisResponse = await response.json();

        const cities = (data.result?.items || [])
            .filter(item => item.type === 'adm_div.city' || item.type === 'adm_div.settlement')
            .map((item) => ({
                id: item.id || '',
                name: item.name || '',
                fullName: item.full_name || item.name || '',
                lat: item.point?.lat || null,
                lon: item.point?.lon || null,
            }))
            .filter(c => c.name);

        res.json({ cities });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid query parameter' });
        }
        console.error('City search error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/location/address?q=...&city_id=...&lat=...&lon=...
// Search for addresses within a specific city
router.get('/address', async (req, res) => {
    try {
        const { q, city_id, lat, lon } = addressSearchSchema.parse(req.query);

        // Build params - prioritize city_id, fallback to coordinates
        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            type: 'street,building,adm_div.district',
            locale: 'ru_KZ',
            fields: 'items.point',
            page_size: '5',
        });

        // If we have city coordinates, use them to constrain search
        if (lat && lon) {
            params.set('location', `${lon},${lat}`);
            params.set('radius', '50000'); // 50km radius from city center
        } else if (city_id) {
            // If only city_id, add it to the query for context
            params.set('q', `${q}`);
            params.set('region_id', String(KAZAKHSTAN_REGION_ID));
        } else {
            // Fallback to Kazakhstan-wide search
            params.set('region_id', String(KAZAKHSTAN_REGION_ID));
        }

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            console.error('2GIS address API error:', response.status, await response.text());
            return res.status(502).json({ error: 'Address search service unavailable' });
        }

        const data: TwoGisResponse = await response.json();

        const addresses = (data.result?.items || []).map((item) => ({
            address: item.full_name || item.address_name || item.name || '',
            lat: item.point?.lat || null,
            lon: item.point?.lon || null,
        })).filter(a => a.address);

        res.json({ addresses });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid query parameters' });
        }
        console.error('Address search error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
