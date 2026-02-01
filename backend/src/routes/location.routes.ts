import { Router } from 'express';
import { z } from 'zod';

const router = Router();

const TWOGIS_API_KEY = '735f4a57-82a6-4eed-bad2-28e8b0f2b89d';
const TWOGIS_SUGGEST_URL = 'https://catalog.api.2gis.com/3.0/suggests';

const citiesSearchSchema = z.object({
    q: z.string().min(1).max(100),
});

const addressSearchSchema = z.object({
    q: z.string().min(1).max(200),
    lat: z.string(),
    lon: z.string(),
});

interface TwoGisSuggestion {
    suggested_text?: string;
    name?: string;
    full_name?: string;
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
// Search for cities using 2GIS Suggest API with suggest_type=city_selector
router.get('/cities', async (req, res) => {
    try {
        const { q } = citiesSearchSchema.parse(req.query);

        // Use 2GIS Suggest API with city_selector type
        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            suggest_type: 'city_selector',
            locale: 'ru_KZ',
        });

        console.log('[2GIS Cities] Request:', `${TWOGIS_SUGGEST_URL}?q=${q}&suggest_type=city_selector`);

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[2GIS Cities] Error:', response.status, errorText);
            return res.status(502).json({ error: 'City search service unavailable' });
        }

        const data: TwoGisResponse = await response.json();
        console.log('[2GIS Cities] Response items:', data.result?.items?.length || 0);

        const cities = (data.result?.items || []).map((item) => ({
            name: item.suggested_text || item.name || '',
            fullName: item.suggested_text || item.full_name || item.name || '',
            lat: item.point?.lat || null,
            lon: item.point?.lon || null,
        })).filter(c => c.name);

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
// Search for addresses using 2GIS Suggest API with suggest_type=address and sort_point
router.get('/addresses', async (req, res) => {
    try {
        const { q, lat, lon } = addressSearchSchema.parse(req.query);

        // Use 2GIS Suggest API with address type and sort_point (lon,lat format)
        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            suggest_type: 'address',
            locale: 'ru_KZ',
            sort_point: `${lon},${lat}`, // 2GIS format: lon,lat
        });

        console.log('[2GIS Addresses] Request:', `${TWOGIS_SUGGEST_URL}?q=${q}&suggest_type=address&sort_point=${lon},${lat}`);

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[2GIS Addresses] Error:', response.status, errorText);
            return res.status(502).json({ error: 'Address search service unavailable' });
        }

        const data: TwoGisResponse = await response.json();
        console.log('[2GIS Addresses] Response items:', data.result?.items?.length || 0);

        const addresses = (data.result?.items || []).map((item) => ({
            address: item.suggested_text || item.full_name || item.name || '',
            lat: item.point?.lat || null,
            lon: item.point?.lon || null,
        })).filter(a => a.address);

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
