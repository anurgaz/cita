import { Router } from 'express';
import { z } from 'zod';

const router = Router();

const TWOGIS_API_KEY = '735f4a57-82a6-4eed-bad2-28e8b0f2b89d';
const TWOGIS_SUGGEST_URL = 'https://catalog.api.2gis.com/3.0/suggests';

// Kazakhstan region_id in 2GIS
const KAZAKHSTAN_REGION_ID = 69;

const searchSchema = z.object({
    q: z.string().min(1).max(200),
});

interface TwoGisSuggestion {
    name?: string;
    full_name?: string;
    address_name?: string;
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

// GET /api/address/search?q=...
router.get('/search', async (req, res) => {
    try {
        const { q } = searchSchema.parse(req.query);

        // Call 2GIS Suggest API
        const params = new URLSearchParams({
            key: TWOGIS_API_KEY,
            q,
            region_id: String(KAZAKHSTAN_REGION_ID),
            type: 'adm_div.city,adm_div.district,street,building,adm_div.settlement',
            locale: 'ru_KZ',
            fields: 'items.point',
            page_size: '5',
        });

        const response = await fetch(`${TWOGIS_SUGGEST_URL}?${params.toString()}`);

        if (!response.ok) {
            console.error('2GIS API error:', response.status, await response.text());
            return res.status(502).json({ error: 'Address search service unavailable' });
        }

        const data: TwoGisResponse = await response.json();

        // Transform response
        const suggestions = (data.result?.items || []).map((item) => ({
            address: item.full_name || item.address_name || item.name || '',
            lat: item.point?.lat || null,
            lon: item.point?.lon || null,
        })).filter(s => s.address);

        res.json({ suggestions });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid query parameter' });
        }
        console.error('Address search error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
