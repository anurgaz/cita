import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

const masterSchema = z.object({
    name: z.string().min(1),
    serviceIds: z.array(z.string()).optional(),
});

// Get masters by business slug (public)
router.get('/business/:slug', async (req, res) => {
    try {
        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        const masters = await prisma.master.findMany({
            where: { businessId: business.id },
            include: { services: true },
            orderBy: { name: 'asc' },
        });

        res.json(masters);
    } catch (error) {
        console.error('Error fetching masters:', error);
        res.status(500).json({ error: 'Failed to fetch masters' });
    }
});

// Get all masters for current business (requires auth)
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const masters = await prisma.master.findMany({
            where: { businessId: req.businessId },
            include: { services: true },
            orderBy: { createdAt: 'desc' },
        });

        res.json(masters);
    } catch (error) {
        console.error('Error fetching masters:', error);
        res.status(500).json({ error: 'Failed to fetch masters' });
    }
});

// Create master (requires auth)
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { name, serviceIds } = masterSchema.parse(req.body);

        const master = await prisma.master.create({
            data: {
                name,
                businessId: req.businessId,
                services: serviceIds ? { connect: serviceIds.map((id) => ({ id })) } : undefined,
            },
            include: { services: true },
        });

        res.status(201).json(master);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error creating master:', error);
        res.status(500).json({ error: 'Failed to create master' });
    }
});

// Update master (requires auth)
router.put('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { name, serviceIds } = masterSchema.parse(req.body);
        const masterId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that master belongs to this business
        const existing = await prisma.master.findFirst({
            where: { id: masterId, businessId },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Master not found' });
        }

        const master = await prisma.master.update({
            where: { id: masterId },
            data: {
                name,
                services: serviceIds ? { set: serviceIds.map((id) => ({ id })) } : undefined,
            },
            include: { services: true },
        });

        res.json(master);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error updating master:', error);
        res.status(500).json({ error: 'Failed to update master' });
    }
});

// Delete master (requires auth)
router.delete('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const masterId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that master belongs to this business
        const existing = await prisma.master.findFirst({
            where: { id: masterId, businessId },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Master not found' });
        }

        await prisma.master.delete({
            where: { id: masterId },
        });

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting master:', error);
        res.status(500).json({ error: 'Failed to delete master' });
    }
});

export default router;
