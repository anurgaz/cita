import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

const businessSchema = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    phone: z.string().min(1),
    email: z.string().email(),
    address: z.string().min(1),
});

// Get business by slug (public)
router.get('/slug/:slug', async (req, res) => {
    try {
        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
            include: {
                services: true,
                masters: {
                    include: { services: true }
                },
                schedules: {
                    orderBy: { dayOfWeek: 'asc' }
                },
            },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        res.json(business);
    } catch (error) {
        console.error('Error fetching business by slug:', error);
        res.status(500).json({ error: 'Failed to fetch business' });
    }
});

// Get current user's business info
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated with this user' });
        }

        const business = await prisma.business.findUnique({
            where: { id: req.businessId },
            include: {
                services: true,
                masters: true,
                schedules: {
                    orderBy: { dayOfWeek: 'asc' }
                },
            },
        });

        res.json(business);
    } catch (error) {
        console.error('Error fetching business info:', error);
        res.status(500).json({ error: 'Failed to fetch business info' });
    }
});

// Update business info (requires auth)
router.put('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated with this user' });
        }

        const data = businessSchema.parse(req.body);

        const business = await prisma.business.update({
            where: { id: req.businessId },
            data,
        });

        res.json(business);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error updating business info:', error);
        res.status(500).json({ error: 'Failed to update business info' });
    }
});

export default router;
