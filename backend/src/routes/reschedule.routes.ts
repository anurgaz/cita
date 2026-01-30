import { Router } from 'express';
import prisma from '../lib/prisma';
import { z } from 'zod';
import eventBus from '../services/event-bus';
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';

const router = Router();

const createProposalSchema = z.object({
    proposedDate: z.string(), // ISO date string
    proposedTime: z.string(), // "HH:MM"
});

// POST /api/reschedule/:bookingId — Create a reschedule proposal (provider, web)
router.post('/:bookingId', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const bookingId = req.params.bookingId as string;
        const businessId = req.businessId as string;
        const data = createProposalSchema.parse(req.body);

        // Use a transaction for atomicity
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch booking, verify ownership
            const booking = await tx.booking.findFirst({
                where: { id: bookingId, businessId },
                include: { business: true, service: true, master: true },
            });

            if (!booking) {
                throw new Error('NOT_FOUND');
            }

            if (!['pending', 'confirmed'].includes(booking.status)) {
                throw new Error('INVALID_STATUS');
            }

            // 2. Check no pending proposal exists
            const existingPending = await tx.rescheduleProposal.findFirst({
                where: {
                    appointmentId: bookingId,
                    status: 'PENDING',
                },
            });

            if (existingPending) {
                throw new Error('PROPOSAL_EXISTS');
            }

            // 3. Create proposal
            const proposal = await tx.rescheduleProposal.create({
                data: {
                    appointmentId: bookingId,
                    oldDate: booking.date,
                    oldTime: booking.time,
                    proposedDate: new Date(data.proposedDate),
                    proposedTime: data.proposedTime,
                    proposedBy: 'PROVIDER_WEB',
                    status: 'PENDING',
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                },
            });

            return { proposal, booking };
        });

        // Emit event outside transaction
        eventBus.emitRescheduleProposed({
            proposal: {
                id: result.proposal.id,
                oldDate: result.proposal.oldDate,
                oldTime: result.proposal.oldTime,
                proposedDate: result.proposal.proposedDate,
                proposedTime: result.proposal.proposedTime,
                proposedBy: 'PROVIDER_WEB',
                status: 'PENDING',
            },
            booking: {
                id: result.booking.id,
                firstName: result.booking.firstName,
                phone: result.booking.phone,
                date: result.booking.date,
                time: result.booking.time,
                status: result.booking.status,
            },
            business: {
                id: result.booking.business.id,
                name: result.booking.business.name,
                slug: result.booking.business.slug,
                address: result.booking.business.address,
                telegramChatId: result.booking.business.telegramChatId,
            },
            service: {
                name: result.booking.service.name,
                price: result.booking.service.price,
                duration: result.booking.service.duration,
            },
            master: { name: result.booking.master.name },
        });

        console.log(`[Reschedule] Proposal ${result.proposal.id} created for booking ${bookingId} via WEB`);

        res.status(201).json(result.proposal);
    } catch (error: any) {
        if (error.message === 'NOT_FOUND') {
            return res.status(404).json({ error: 'Booking not found' });
        }
        if (error.message === 'INVALID_STATUS') {
            return res.status(409).json({ error: 'Booking cannot be rescheduled in current status' });
        }
        if (error.message === 'PROPOSAL_EXISTS') {
            return res.status(409).json({ error: 'A pending proposal already exists for this booking' });
        }
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error creating reschedule proposal:', error);
        res.status(500).json({ error: 'Failed to create proposal' });
    }
});

// GET /api/reschedule/:bookingId — Get proposals for a booking (provider, web)
router.get('/:bookingId', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const bookingId = req.params.bookingId as string;
        const businessId = req.businessId as string;

        const booking = await prisma.booking.findFirst({
            where: { id: bookingId, businessId },
        });

        if (!booking) {
            return res.status(404).json({ error: 'Booking not found' });
        }

        const proposals = await prisma.rescheduleProposal.findMany({
            where: { appointmentId: bookingId },
            orderBy: { createdAt: 'desc' },
        });

        // Lazy expiration: mark overdue PENDING proposals as EXPIRED
        const now = new Date();
        for (const p of proposals) {
            if (p.status === 'PENDING' && p.expiresAt < now) {
                await prisma.rescheduleProposal.update({
                    where: { id: p.id },
                    data: { status: 'EXPIRED' },
                });
                (p as any).status = 'EXPIRED';
                console.log(`[Reschedule] Proposal ${p.id} expired (lazy check)`);
            }
        }

        res.json(proposals);
    } catch (error) {
        console.error('Error fetching proposals:', error);
        res.status(500).json({ error: 'Failed to fetch proposals' });
    }
});

export default router;
