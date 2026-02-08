import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

const serviceSchema = z.object({
    name: z.string().min(1),
    duration: z.number().positive(), // Must be > 0 minutes
    price: z.number().nonnegative(), // Can be 0 for free services
    description: z.string().optional(),
    masterIds: z.array(z.string()).optional(),
    categoryId: z.string().optional().nullable(),
});

// Get services by business slug (public)
router.get('/business/:slug', async (req, res) => {
    try {
        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        const services = await prisma.service.findMany({
            where: { businessId: business.id },
            include: { masters: true, category: true },
            orderBy: { name: 'asc' },
        });

        res.json(services);
    } catch (error) {
        console.error('Error fetching services:', error);
        res.status(500).json({ error: 'Failed to fetch services' });
    }
});

// Get all services for current business (requires auth)
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const services = await prisma.service.findMany({
            where: { businessId: req.businessId },
            include: { masters: true, category: true },
            orderBy: { createdAt: 'desc' },
        });

        res.json(services);
    } catch (error) {
        console.error('Error fetching services:', error);
        res.status(500).json({ error: 'Failed to fetch services' });
    }
});

// Create service (requires auth)
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { name, duration, price, description, masterIds, categoryId } = serviceSchema.parse(req.body);

        const service = await prisma.service.create({
            data: {
                name,
                duration,
                price,
                description,
                business: {
                    connect: { id: req.businessId }
                },
                masters: masterIds && masterIds.length > 0 ? {
                    connect: masterIds.map(id => ({ id }))
                } : undefined,
                category: categoryId ? { connect: { id: categoryId } } : undefined,
            },
            include: { masters: true, category: true } // Include masters and category in response
        });

        res.status(201).json(service);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error creating service:', error);
        res.status(500).json({ error: 'Failed to create service' });
    }
});

// Update service (requires auth)
router.put('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { name, duration, price, description, masterIds, categoryId } = serviceSchema.parse(req.body);
        const serviceId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that service belongs to this business
        const existing = await prisma.service.findFirst({
            where: { id: serviceId, businessId },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Service not found' });
        }

        const service = await prisma.service.update({
            where: { id: serviceId },
            data: {
                name,
                duration,
                price,
                description,
                masters: masterIds ? {
                    set: masterIds.map(id => ({ id }))
                } : undefined,
                category: categoryId !== undefined ? (categoryId ? { connect: { id: categoryId } } : { disconnect: true }) : undefined,
            },
            include: { masters: true, category: true }
        });

        res.json(service);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error updating service:', error);
        res.status(500).json({ error: 'Failed to update service' });
    }
});

// Delete service (requires auth)
router.delete('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const serviceId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that service belongs to this business
        const existing = await prisma.service.findFirst({
            where: { id: serviceId, businessId },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Service not found' });
        }

        await prisma.service.delete({
            where: { id: serviceId },
        });

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting service:', error);
        res.status(500).json({ error: 'Failed to delete service' });
    }
});

export default router;
