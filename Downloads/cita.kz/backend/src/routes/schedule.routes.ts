import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

const scheduleSchema = z.object({
    dayOfWeek: z.number().min(0).max(6),
    startTime: z.string(),
    endTime: z.string(),
    isActive: z.boolean(),
});

// Get schedule by business slug (public)
router.get('/business/:slug', async (req, res) => {
    try {
        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        const schedule = await prisma.schedule.findMany({
            where: { businessId: business.id },
            orderBy: { dayOfWeek: 'asc' },
        });

        res.json(schedule);
    } catch (error) {
        console.error('Error fetching schedule:', error);
        res.status(500).json({ error: 'Failed to fetch schedule' });
    }
});

// Get schedule for current business (requires auth)
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const schedule = await prisma.schedule.findMany({
            where: { businessId: req.businessId },
            orderBy: { dayOfWeek: 'asc' },
        });

        res.json(schedule);
    } catch (error) {
        console.error('Error fetching schedule:', error);
        res.status(500).json({ error: 'Failed to fetch schedule' });
    }
});

// Update schedule (requires auth)
router.put('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const data = scheduleSchema.parse(req.body);
        const scheduleId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that schedule belongs to this business
        const existing = await prisma.schedule.findFirst({
            where: { id: scheduleId, businessId },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        const schedule = await prisma.schedule.update({
            where: { id: scheduleId },
            data,
        });

        res.json(schedule);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error updating schedule:', error);
        res.status(500).json({ error: 'Failed to update schedule' });
    }
});

export default router;
