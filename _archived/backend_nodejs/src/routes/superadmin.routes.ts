import { Router, Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { z } from 'zod';
import { authenticateSuperAdmin, SuperAdminRequest } from '../middleware/superadmin.middleware';

const router = Router();

const loginSchema = z.object({
    email: z.string().min(1), // Accept any username (not just email)
    password: z.string().min(1),
});

const updateBusinessSchema = z.object({
    name: z.string().min(1).optional(),
    phone: z.string().min(10).optional(),
    email: z.string().email().optional(),
    address: z.string().optional(),
    description: z.string().optional(),
});

const updateBookingSchema = z.object({
    status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
});

// ===============================
// AUTH
// ===============================

router.post('/login', async (req, res) => {
    try {
        const { email, password } = loginSchema.parse(req.body);

        const superadminEmail = process.env.SUPERADMIN_EMAIL;
        const superadminPassword = process.env.SUPERADMIN_PASSWORD;

        if (!superadminEmail || !superadminPassword) {
            console.error('SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD environment variables are required');
            return res.status(500).json({ error: 'Server configuration error' });
        }

        if (email !== superadminEmail || password !== superadminPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const secret = process.env.SUPERADMIN_JWT_SECRET;
        if (!secret) {
            console.error('SUPERADMIN_JWT_SECRET environment variable is required');
            return res.status(500).json({ error: 'Server configuration error' });
        }
        const token = jwt.sign(
            { isSuperAdmin: true },
            secret,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            admin: {
                email: superadminEmail,
                role: 'superadmin',
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Super admin login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ===============================
// BUSINESSES (Providers)
// ===============================

router.get('/businesses', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const search = req.query.search as string || '';

        const where = search ? {
            OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { phone: { contains: search } },
                { email: { contains: search, mode: 'insensitive' as const } },
                { slug: { contains: search } },
            ],
        } : {};

        const [businesses, total] = await Promise.all([
            prisma.business.findMany({
                where,
                include: {
                    admins: {
                        select: { id: true, email: true, name: true },
                    },
                    _count: {
                        select: {
                            services: true,
                            masters: true,
                            bookings: true,
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.business.count({ where }),
        ]);

        res.json({
            businesses,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Get businesses error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/businesses/:id', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const id = req.params.id as string;

        const business = await prisma.business.findUnique({
            where: { id },
            include: {
                admins: {
                    select: { id: true, email: true, name: true },
                },
                services: true,
                masters: true,
                schedules: true,
                _count: {
                    select: { bookings: true },
                },
            },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        res.json(business);
    } catch (error) {
        console.error('Get business error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.put('/businesses/:id', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const data = updateBusinessSchema.parse(req.body);

        const business = await prisma.business.update({
            where: { id },
            data,
            include: {
                admins: {
                    select: { id: true, email: true, name: true },
                },
            },
        });

        res.json(business);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Update business error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.delete('/businesses/:id', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const id = req.params.id as string;

        // Delete in order due to foreign keys
        await prisma.$transaction(async (tx) => {
            // Delete bookings first
            await tx.booking.deleteMany({ where: { businessId: id } });
            // Delete schedules
            await tx.schedule.deleteMany({ where: { businessId: id } });
            // Delete master-service relations (handled by cascade)
            await tx.master.deleteMany({ where: { businessId: id } });
            // Delete services
            await tx.service.deleteMany({ where: { businessId: id } });
            // Delete admins
            await tx.admin.deleteMany({ where: { businessId: id } });
            // Finally delete business
            await tx.business.delete({ where: { id } });
        });

        res.status(204).send();
    } catch (error) {
        console.error('Delete business error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ===============================
// BOOKINGS (Clients)
// ===============================

router.get('/bookings', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;
        const status = req.query.status as string;
        const businessId = req.query.businessId as string;
        const search = req.query.search as string || '';

        const where: any = {};

        if (status) {
            where.status = status;
        }

        if (businessId) {
            where.businessId = businessId;
        }

        if (search) {
            where.OR = [
                { firstName: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search } },
            ];
        }

        const [bookings, total] = await Promise.all([
            prisma.booking.findMany({
                where,
                include: {
                    business: {
                        select: { id: true, name: true, slug: true },
                    },
                    service: {
                        select: { id: true, name: true, price: true },
                    },
                    master: {
                        select: { id: true, name: true },
                    },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.booking.count({ where }),
        ]);

        res.json({
            bookings,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Get bookings error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/bookings/:id', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const id = req.params.id as string;

        const booking = await prisma.booking.findUnique({
            where: { id },
            include: {
                business: true,
                service: true,
                master: true,
            },
        });

        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        res.json(booking);
    } catch (error) {
        console.error('Get booking error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.patch('/bookings/:id', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const { status } = updateBookingSchema.parse(req.body);

        const booking = await prisma.booking.update({
            where: { id },
            data: { status },
            include: {
                business: {
                    select: { id: true, name: true },
                },
                service: {
                    select: { id: true, name: true },
                },
            },
        });

        res.json(booking);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Update booking error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.delete('/bookings/:id', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const id = req.params.id as string;

        await prisma.booking.delete({ where: { id } });

        res.status(204).send();
    } catch (error) {
        console.error('Delete booking error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ===============================
// STATS
// ===============================

router.get('/stats', authenticateSuperAdmin, async (req: SuperAdminRequest, res: Response) => {
    try {
        const [
            totalBusinesses,
            totalBookings,
            totalServices,
            totalMasters,
            pendingBookings,
            todayBookings,
        ] = await Promise.all([
            prisma.business.count(),
            prisma.booking.count(),
            prisma.service.count(),
            prisma.master.count(),
            prisma.booking.count({ where: { status: 'pending' } }),
            prisma.booking.count({
                where: {
                    date: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0)),
                        lt: new Date(new Date().setHours(23, 59, 59, 999)),
                    },
                },
            }),
        ]);

        res.json({
            totalBusinesses,
            totalBookings,
            totalServices,
            totalMasters,
            pendingBookings,
            todayBookings,
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
