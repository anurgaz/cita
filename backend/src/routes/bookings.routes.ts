import { Router } from 'express';
import prisma from '../lib/prisma';
import { z } from 'zod';
import { sendNewBookingToProviderTelegram, sendBookingStatusToClient } from '../services/telegram.service';
import { normalizePhone } from '../utils/phone';

const router = Router();

const bookingSchema = z.object({
    firstName: z.string().min(1),
    phone: z.string().min(1),
    notes: z.string().optional(),
    date: z.string(), // ISO date string
    time: z.string(),
    serviceId: z.string(),
    masterId: z.string(),
    // telegramChatId // REMOVED
});

const updateBookingSchema = z.object({
    status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
});

const editBookingSchema = z.object({
    firstName: z.string().min(1).optional(),
    phone: z.string().min(1).optional(),
    notes: z.string().optional(),
    date: z.string().optional(),
    time: z.string().optional(),
    serviceId: z.string().optional(),
    masterId: z.string().optional(),
    status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']).optional(),
});

// Get booking status by ID (public - for client success page)
router.get('/status/:id', async (req, res) => {
    try {
        const booking = await prisma.booking.findUnique({
            where: { id: req.params.id },
            select: {
                id: true,
                status: true,
                firstName: true,
                date: true,
                time: true,
                service: { select: { name: true } },
                master: { select: { name: true } },
                business: { select: { name: true, address: true } },
            },
        });

        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        res.json(booking);
    } catch (error) {
        console.error('Error fetching booking status:', error);
        res.status(500).json({ error: 'Failed to fetch booking status' });
    }
});

// Confirm/reject booking via Telegram bot callback (public - called by bot)
router.post('/telegram-action/:id', async (req, res) => {
    try {
        const { action, chatId } = req.body;
        const bookingId = req.params.id;

        if (!action || !['confirm', 'reject'].includes(action)) {
            return res.status(400).json({ error: 'Invalid action' });
        }

        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        // Verify that chatId matches business telegramChatId
        if (booking.business.telegramChatId !== chatId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const newStatus = action === 'confirm' ? 'confirmed' : 'cancelled';

        const updatedBooking = await prisma.booking.update({
            where: { id: bookingId },
            data: { status: newStatus },
            include: { service: true, master: true, business: true },
        });

        // Notify client via Telegram if subscribed
        const subscriber = await prisma.telegramSubscriber.findUnique({
            where: { phone: booking.phone },
        });

        if (subscriber) {
            sendBookingStatusToClient(subscriber.telegramChatId, {
                status: newStatus,
                businessName: booking.business.name,
                serviceName: booking.service.name,
                masterName: booking.master.name,
                date: booking.date,
                time: booking.time,
            }).catch(console.error);
        }

        res.json(updatedBooking);
    } catch (error) {
        console.error('Error processing telegram action:', error);
        res.status(500).json({ error: 'Failed to process action' });
    }
});

// Get busy slots for a date (public)
router.get('/business/:slug/slots', async (req, res) => {
    try {
        const { date } = req.query;

        if (!date || typeof date !== 'string') {
            return res.status(400).json({ error: 'Date parameter is required (YYYY-MM-DD)' });
        }

        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        // Parse date query to start and end of day
        const queryDate = new Date(date);
        const startOfDay = new Date(queryDate.setHours(0, 0, 0, 0));
        const endOfDay = new Date(queryDate.setHours(23, 59, 59, 999));

        const bookings = await prisma.booking.findMany({
            where: {
                businessId: business.id,
                date: {
                    gte: startOfDay,
                    lte: endOfDay,
                },
                status: {
                    not: 'cancelled'
                }
            },
            select: {
                time: true,
                service: {
                    select: {
                        duration: true
                    }
                }
            }
        });

        // Helper to generate 15-minute slots for a booking
        const generateBusySlots = (startTime: string, durationMinutes: number) => {
            const slots = [];
            const [startHour, startMinute] = startTime.split(':').map(Number);
            const startTotalMinutes = startHour * 60 + startMinute;

            // Calculate how many 15-minute slots this booking occupies
            // We ceil to the nearest 15 min to be safe
            const slotsCount = Math.ceil(durationMinutes / 15);

            for (let i = 0; i < slotsCount; i++) {
                const currentTotalMinutes = startTotalMinutes + (i * 15);
                const hour = Math.floor(currentTotalMinutes / 60);
                const minute = currentTotalMinutes % 60;

                // Format HH:MM
                const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
                slots.push(timeString);
            }
            return slots;
        };

        const busySlotsSet = new Set<string>();

        bookings.forEach(booking => {
            const bookingSlots = generateBusySlots(booking.time, booking.service.duration);
            bookingSlots.forEach(slot => busySlotsSet.add(slot));
        });

        const busySlots = Array.from(busySlotsSet);

        res.json(busySlots);
    } catch (error) {
        console.error('Error fetching slots:', error);
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
});

// Create booking by business slug (public)
router.post('/business/:slug', async (req, res) => {
    try {
        const business = await prisma.business.findUnique({
            where: { slug: req.params.slug },
        });

        if (!business) {
            return res.status(404).json({ error: 'Business not found' });
        }

        const data = bookingSchema.parse(req.body);

        // Нормализуем телефон клиента
        const normalizedPhone = normalizePhone(data.phone);

        const booking = await prisma.booking.create({
            data: {
                firstName: data.firstName,
                phone: normalizedPhone,
                notes: data.notes,
                date: new Date(data.date),
                time: data.time,
                serviceId: data.serviceId,
                masterId: data.masterId,
                businessId: business.id,
                status: 'pending',
            },
            include: { service: true, master: true },
        });

        const commonData = {
            bookingId: booking.id,
            customerPhone: normalizedPhone,
            customerName: data.firstName,
            businessName: business.name,
            serviceName: booking.service.name,
            masterName: booking.master.name,
            date: booking.date,
            time: booking.time,
            price: booking.service.price,
            address: business.address,
            notes: data.notes,
        };

        // Send Telegram notification to provider if they have chat ID
        if (business.telegramChatId) {
            sendNewBookingToProviderTelegram(business.telegramChatId, commonData).catch(console.error);
        }

        res.status(201).json(booking);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error creating booking:', error);
        res.status(500).json({ error: 'Failed to create booking' });
    }
});

// Get all bookings for current business (requires auth)
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';

router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const bookings = await prisma.booking.findMany({
            where: { businessId: req.businessId },
            include: { service: true, master: true },
            orderBy: { date: 'desc' },
        });

        res.json(bookings);
    } catch (error) {
        console.error('Error fetching bookings:', error);
        res.status(500).json({ error: 'Failed to fetch bookings' });
    }
});

// Update booking (full edit - requires auth)
router.patch('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const data = editBookingSchema.parse(req.body);
        const bookingId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that booking belongs to this business
        const existing = await prisma.booking.findFirst({
            where: { id: bookingId, businessId },
            include: { business: true, service: true, master: true },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        // Prepare update data
        const updateData: any = {};
        if (data.firstName) updateData.firstName = data.firstName;
        if (data.phone) updateData.phone = normalizePhone(data.phone);
        if (data.notes !== undefined) updateData.notes = data.notes;
        if (data.date) updateData.date = new Date(data.date);
        if (data.time) updateData.time = data.time;
        if (data.serviceId) updateData.serviceId = data.serviceId;
        if (data.masterId) updateData.masterId = data.masterId;
        if (data.status) updateData.status = data.status;

        const booking = await prisma.booking.update({
            where: { id: bookingId },
            data: updateData,
            include: { service: true, master: true, business: true },
        });

        // If status changed to confirmed/cancelled, notify client
        if (data.status && data.status !== existing.status) {
            const subscriber = await prisma.telegramSubscriber.findUnique({
                where: { phone: existing.phone },
            });

            if (subscriber && (data.status === 'confirmed' || data.status === 'cancelled')) {
                sendBookingStatusToClient(subscriber.telegramChatId, {
                    status: data.status,
                    businessName: booking.business.name,
                    serviceName: booking.service.name,
                    masterName: booking.master.name,
                    date: booking.date,
                    time: booking.time,
                }).catch(console.error);
            }
        }

        res.json(booking);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error updating booking:', error);
        res.status(500).json({ error: 'Failed to update booking' });
    }
});

// Delete booking (requires auth)
router.delete('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const bookingId = req.params.id as string;
        const businessId = req.businessId as string;

        // Check that booking belongs to this business and get full details for notification
        const existing = await prisma.booking.findFirst({
            where: { id: bookingId, businessId },
            include: { business: true, service: true, master: true },
        });

        if (!existing) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        // Delete the booking
        await prisma.booking.delete({
            where: { id: bookingId },
        });

        // Notify client via Telegram if subscribed
        const subscriber = await prisma.telegramSubscriber.findUnique({
            where: { phone: existing.phone },
        });

        if (subscriber) {
            sendBookingStatusToClient(subscriber.telegramChatId, {
                status: 'cancelled',
                businessName: existing.business.name,
                serviceName: existing.service.name,
                masterName: existing.master.name,
                date: existing.date,
                time: existing.time,
                isDeleted: true,
            }).catch(console.error);
        }

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting booking:', error);
        res.status(500).json({ error: 'Failed to delete booking' });
    }
});

export default router;
