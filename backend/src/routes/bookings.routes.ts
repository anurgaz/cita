import { Router } from 'express';
import prisma from '../lib/prisma';
import { z } from 'zod';
import eventBus from '../services/event-bus';
import { normalizePhone } from '../utils/phone';

const router = Router();

const bookingSchema = z.object({
    firstName: z.string().min(1),
    phone: z.string().min(1),
    notes: z.string().optional(),
    date: z.string(), // ISO date string
    time: z.string(),
    serviceId: z.string(),
    masterId: z.string().optional(),
    recaptchaToken: z.string().optional(),
});

// Verify reCAPTCHA v3 token with Google
async function verifyRecaptcha(token: string): Promise<boolean> {
    const secretKey = process.env.RECAPTCHA_SECRET_KEY;
    if (!secretKey) return true; // Skip if not configured

    try {
        const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `secret=${secretKey}&response=${token}`,
        });
        const data = await response.json() as { success: boolean; score?: number };
        return data.success && (data.score === undefined || data.score >= 0.3);
    } catch {
        console.error('reCAPTCHA verification failed');
        return false;
    }
}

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

// Helper: convert "HH:MM" to total minutes
const timeToMinutes = (time: string): number => {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
};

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
                service: { select: { name: true, duration: true } },
                master: { select: { name: true } },
                business: { select: { name: true, address: true, description: true } },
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

        const oldStatus = booking.status;
        const newStatus = action === 'confirm' ? 'confirmed' : 'cancelled';

        const updatedBooking = await prisma.booking.update({
            where: { id: bookingId },
            data: { status: newStatus },
            include: { service: true, master: true, business: true },
        });

        // Emit event — notification service handles Telegram delivery
        eventBus.emitBookingStatusChanged({
            booking: {
                id: updatedBooking.id,
                firstName: updatedBooking.firstName,
                phone: updatedBooking.phone,
                date: updatedBooking.date,
                time: updatedBooking.time,
                status: newStatus,
                notes: updatedBooking.notes || undefined,
            },
            business: {
                id: updatedBooking.business.id,
                name: updatedBooking.business.name,
                slug: updatedBooking.business.slug,
                address: updatedBooking.business.address,
                description: updatedBooking.business.description || undefined,
                telegramChatId: updatedBooking.business.telegramChatId,
            },
            service: {
                name: updatedBooking.service.name,
                price: updatedBooking.service.price,
                duration: updatedBooking.service.duration,
            },
            master: { name: updatedBooking.master.name },
            oldStatus,
            newStatus,
        });

        res.json(updatedBooking);
    } catch (error) {
        console.error('Error processing telegram action:', error);
        res.status(500).json({ error: 'Failed to process action' });
    }
});

// Get busy slots for a date (public)
// Optional query params: masterId — filter by specific master; omit for "any master" mode
router.get('/business/:slug/slots', async (req, res) => {
    try {
        const { date, masterId } = req.query;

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

        // Helper to generate 15-minute slots for a booking
        const generateBusySlots = (startTime: string, durationMinutes: number) => {
            const slots: string[] = [];
            const [startHour, startMinute] = startTime.split(':').map(Number);
            const startTotalMinutes = startHour * 60 + startMinute;

            const slotsCount = Math.ceil(durationMinutes / 15);

            for (let i = 0; i < slotsCount; i++) {
                const currentTotalMinutes = startTotalMinutes + (i * 15);
                const hour = Math.floor(currentTotalMinutes / 60);
                const minute = currentTotalMinutes % 60;

                const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
                slots.push(timeString);
            }
            return slots;
        };

        if (masterId && typeof masterId === 'string') {
            // Per-master mode: return slots busy for this specific master
            const bookings = await prisma.booking.findMany({
                where: {
                    businessId: business.id,
                    masterId,
                    date: { gte: startOfDay, lte: endOfDay },
                    status: { not: 'cancelled' },
                },
                select: {
                    time: true,
                    service: { select: { duration: true } },
                },
            });

            const busySlotsSet = new Set<string>();
            bookings.forEach(booking => {
                generateBusySlots(booking.time, booking.service.duration)
                    .forEach(slot => busySlotsSet.add(slot));
            });

            return res.json(Array.from(busySlotsSet));
        }

        // "Any master" mode: a slot is busy only if ALL masters are booked at that time
        const masters = await prisma.master.findMany({
            where: { businessId: business.id },
            select: { id: true },
        });

        if (masters.length === 0) {
            return res.json([]);
        }

        const bookings = await prisma.booking.findMany({
            where: {
                businessId: business.id,
                date: { gte: startOfDay, lte: endOfDay },
                status: { not: 'cancelled' },
            },
            select: {
                masterId: true,
                time: true,
                service: { select: { duration: true } },
            },
        });

        // For each slot, track which masters are busy
        const slotBusyMasters = new Map<string, Set<string>>();

        bookings.forEach(booking => {
            const slots = generateBusySlots(booking.time, booking.service.duration);
            slots.forEach(slot => {
                if (!slotBusyMasters.has(slot)) {
                    slotBusyMasters.set(slot, new Set());
                }
                slotBusyMasters.get(slot)!.add(booking.masterId);
            });
        });

        // A slot is busy only when ALL masters are occupied
        const totalMasters = masters.length;
        const busySlots: string[] = [];

        slotBusyMasters.forEach((busyMasterIds, slot) => {
            if (busyMasterIds.size >= totalMasters) {
                busySlots.push(slot);
            }
        });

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

        // Verify reCAPTCHA token if secret key is configured
        if (process.env.RECAPTCHA_SECRET_KEY) {
            if (!data.recaptchaToken) {
                return res.status(400).json({ error: 'reCAPTCHA verification required' });
            }
            const isHuman = await verifyRecaptcha(data.recaptchaToken);
            if (!isHuman) {
                return res.status(403).json({ error: 'reCAPTCHA verification failed' });
            }
        }

        const normalizedPhone = normalizePhone(data.phone);

        let assignedMasterId = data.masterId;

        // Auto-assign master if not provided ("Any master" mode)
        if (!assignedMasterId) {
            const bookingDate = new Date(data.date);
            const startOfDay = new Date(bookingDate);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(bookingDate);
            endOfDay.setHours(23, 59, 59, 999);

            // Get the selected service duration for conflict check
            const service = await prisma.service.findUnique({
                where: { id: data.serviceId },
                select: { duration: true },
            });

            if (!service) {
                return res.status(400).json({ error: 'Service not found' });
            }

            // Get all masters for this business, ordered by booking count (least busy first)
            const masters = await prisma.master.findMany({
                where: { businessId: business.id },
                include: {
                    bookings: {
                        where: {
                            date: { gte: startOfDay, lte: endOfDay },
                            status: { not: 'cancelled' },
                        },
                        select: {
                            time: true,
                            service: { select: { duration: true } },
                        },
                    },
                },
            });

            // Sort by number of bookings (least busy first)
            masters.sort((a, b) => a.bookings.length - b.bookings.length);

            // Helper: check if requested time conflicts with existing bookings
            const hasConflict = (existingBookings: { time: string; service: { duration: number } }[]) => {
                const requestedStart = timeToMinutes(data.time);
                const requestedEnd = requestedStart + service.duration;

                return existingBookings.some(b => {
                    const bStart = timeToMinutes(b.time);
                    const bEnd = bStart + b.service.duration;
                    return requestedStart < bEnd && requestedEnd > bStart;
                });
            };

            const availableMaster = masters.find(m => !hasConflict(m.bookings));

            if (!availableMaster) {
                return res.status(409).json({ error: 'No available master for this time slot' });
            }

            assignedMasterId = availableMaster.id;
        }

        const booking = await prisma.booking.create({
            data: {
                firstName: data.firstName,
                phone: normalizedPhone,
                notes: data.notes,
                date: new Date(data.date),
                time: data.time,
                serviceId: data.serviceId,
                masterId: assignedMasterId,
                businessId: business.id,
                status: 'pending',
            },
            include: { service: true, master: true },
        });

        // Emit event — notification service handles Telegram delivery
        eventBus.emitBookingCreated({
            booking: {
                id: booking.id,
                firstName: booking.firstName,
                phone: normalizedPhone,
                date: booking.date,
                time: booking.time,
                status: 'pending',
                notes: data.notes,
            },
            business: {
                id: business.id,
                name: business.name,
                slug: business.slug,
                address: business.address,
                description: business.description || undefined,
                telegramChatId: business.telegramChatId,
            },
            service: {
                name: booking.service.name,
                price: booking.service.price,
                duration: booking.service.duration,
            },
            master: { name: booking.master.name },
        });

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

        // Block date/time changes while a reschedule proposal is pending
        if (data.date || data.time) {
            const pendingProposal = await prisma.rescheduleProposal.findFirst({
                where: {
                    appointmentId: bookingId,
                    status: 'PENDING',
                },
            });
            if (pendingProposal) {
                return res.status(409).json({
                    error: 'Cannot change date/time while a reschedule proposal is pending',
                });
            }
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

        // If status changed to confirmed/cancelled, emit event
        if (data.status && data.status !== existing.status) {
            eventBus.emitBookingStatusChanged({
                booking: {
                    id: booking.id,
                    firstName: booking.firstName,
                    phone: booking.phone,
                    date: booking.date,
                    time: booking.time,
                    status: data.status,
                    notes: booking.notes || undefined,
                },
                business: {
                    id: booking.business.id,
                    name: booking.business.name,
                    slug: booking.business.slug,
                    address: booking.business.address,
                    description: booking.business.description || undefined,
                    telegramChatId: booking.business.telegramChatId,
                },
                service: {
                    name: booking.service.name,
                    price: booking.service.price,
                    duration: booking.service.duration,
                },
                master: { name: booking.master.name },
                oldStatus: existing.status,
                newStatus: data.status,
            });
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

        // Emit event for notification
        eventBus.emitBookingStatusChanged({
            booking: {
                id: existing.id,
                firstName: existing.firstName,
                phone: existing.phone,
                date: existing.date,
                time: existing.time,
                status: 'cancelled',
                notes: existing.notes || undefined,
            },
            business: {
                id: existing.business.id,
                name: existing.business.name,
                slug: existing.business.slug,
                address: existing.business.address,
                description: existing.business.description || undefined,
                telegramChatId: existing.business.telegramChatId,
            },
            service: {
                name: existing.service.name,
                price: existing.service.price,
                duration: existing.service.duration,
            },
            master: { name: existing.master.name },
            oldStatus: existing.status,
            newStatus: 'cancelled',
            isDeleted: true,
        });

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting booking:', error);
        res.status(500).json({ error: 'Failed to delete booking' });
    }
});

export default router;
