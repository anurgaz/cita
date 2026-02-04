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
    masterId: z.string().optional().nullable(),
});

// Get schedule by business slug (public)
// Optional query param: masterId - if provided, returns effective schedule for that master
router.get('/business/:slug', async (req, res) => {
    try {
        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        const masterId = req.query.masterId as string | undefined;

        if (masterId) {
            // Fetch default schedule
            const defaultSchedule = await prisma.schedule.findMany({
                where: { businessId: business.id, masterId: null },
                orderBy: { dayOfWeek: 'asc' },
            });

            // Fetch master overrides
            const masterSchedule = await prisma.schedule.findMany({
                where: { businessId: business.id, masterId },
                orderBy: { dayOfWeek: 'asc' },
            });

            // Merge: Master Schedule > Default Schedule
            // Create a map of dayOfWeek -> Schedule
            const scheduleMap = new Map();

            // Populate with default first
            defaultSchedule.forEach(s => scheduleMap.set(s.dayOfWeek, s));

            // Overwrite with master specific
            masterSchedule.forEach(s => scheduleMap.set(s.dayOfWeek, s));

            // Convert back to array (0-6)
            const effectiveSchedule = Array.from(scheduleMap.values()).sort((a, b) => a.dayOfWeek - b.dayOfWeek);

            return res.json(effectiveSchedule);
        }

        // Default behavior (business schedule only? or all? Legacy behavior was just findMany businessId)
        // If we want just the "Base" schedule displayed on landing, we should filter masterId: null.
        // But let's keep it safe compatible with existing admin UI which calls other endpoints usually.
        // Admin UI uses GET /, not this public one.
        // Booking page uses this.

        // If no master specified, return ONLY the default business schedule (masterId: null)
        // This is safer than returning random master schedules mixed in.
        const schedule = await prisma.schedule.findMany({
            where: { businessId: business.id, masterId: null },
            orderBy: { dayOfWeek: 'asc' },
        });

        res.json(schedule);
    } catch (error) {
        console.error('Error fetching schedule:', error);
        res.status(500).json({ error: 'Failed to fetch schedule' });
    }
});

// Get schedule for current business (requires auth)
// Query param: masterId (optional) - if provided, returns master-specific schedule
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const masterId = req.query.masterId as string | undefined;

        const schedule = await prisma.schedule.findMany({
            where: {
                businessId: req.businessId,
                masterId: masterId || null, // null = business default schedule
            },
            orderBy: { dayOfWeek: 'asc' },
        });

        res.json(schedule);
    } catch (error) {
        console.error('Error fetching schedule:', error);
        res.status(500).json({ error: 'Failed to fetch schedule' });
    }
});

// Get schedule for a specific master
router.get('/master/:masterId', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const masterId = req.params.masterId as string;

        // Verify master belongs to this business
        const master = await prisma.master.findFirst({
            where: { id: masterId, businessId: req.businessId },
        });

        if (!master) {
            return res.status(404).json({ error: 'Master not found' });
        }

        // Get master-specific schedule, or create from business default if not exists
        const schedule = await prisma.schedule.findMany({
            where: { businessId: req.businessId, masterId },
            orderBy: { dayOfWeek: 'asc' },
        });

        // If no master-specific schedule exists, return empty array
        // Frontend will use business default in this case
        res.json(schedule);
    } catch (error) {
        console.error('Error fetching master schedule:', error);
        res.status(500).json({ error: 'Failed to fetch master schedule' });
    }
});

// Create master schedule (copy from business default or create new)
router.post('/master/:masterId', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const masterId = req.params.masterId as string;
        const businessId = req.businessId as string;

        // Verify master belongs to this business
        const master = await prisma.master.findFirst({
            where: { id: masterId, businessId },
        });

        if (!master) {
            return res.status(404).json({ error: 'Master not found' });
        }

        // Check if master schedule already exists
        const existingSchedule = await prisma.schedule.findMany({
            where: { businessId, masterId },
        });

        if (existingSchedule.length > 0) {
            return res.status(400).json({ error: 'Master schedule already exists' });
        }

        // Copy from business default schedule
        const businessSchedule = await prisma.schedule.findMany({
            where: { businessId, masterId: null },
        });

        // Create master-specific schedules
        const createdSchedules = await prisma.$transaction(
            businessSchedule.map(s =>
                prisma.schedule.create({
                    data: {
                        dayOfWeek: s.dayOfWeek,
                        startTime: s.startTime,
                        endTime: s.endTime,
                        isActive: s.isActive,
                        businessId,
                        masterId,
                    },
                })
            )
        );

        res.json(createdSchedules);
    } catch (error) {
        console.error('Error creating master schedule:', error);
        res.status(500).json({ error: 'Failed to create master schedule' });
    }
});

// Delete master schedule (revert to business default)
router.delete('/master/:masterId', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const masterId = req.params.masterId as string;
        const businessId = req.businessId as string;

        // Verify master belongs to this business
        const master = await prisma.master.findFirst({
            where: { id: masterId, businessId },
        });

        if (!master) {
            return res.status(404).json({ error: 'Master not found' });
        }

        // Delete all master-specific schedules
        await prisma.schedule.deleteMany({
            where: { businessId, masterId },
        });

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting master schedule:', error);
        res.status(500).json({ error: 'Failed to delete master schedule' });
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
