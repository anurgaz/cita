/// <reference path="./telegram-service.d.ts" />
import { Router } from 'express';
import prisma from '../lib/prisma';
import { z } from 'zod';
import { sendBookingNotification, sendNewBookingToProvider } from '../services/whatsapp.service';
import { sendTelegramMessage, formatBookingMessage, formatClientConfirmationMessage } from '../services/telegram.service';

const router = Router();

const bookingSchema = z.object({
    firstName: z.string().min(1),
    phone: z.string().min(1),
    notes: z.string().optional(),
    date: z.string(), // ISO date string
    time: z.string(),
    serviceId: z.string(),
    masterId: z.string(),
    // Опционально: Telegram Chat ID клиента, если он пришел через бота или авторизовался
    telegramChatId: z.string().optional(),
});

const updateBookingSchema = z.object({
    status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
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

        const booking = await prisma.booking.create({
            data: {
                firstName: data.firstName,
                phone: data.phone,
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
            customerPhone: data.phone,
            customerName: data.firstName,
            businessName: business.name,
            serviceName: booking.service.name,
            masterName: booking.master.name,
            date: booking.date.toLocaleDateString('ru-RU'),
            time: booking.time,
            price: booking.service.price,
            address: business.address,
            notes: data.notes
        };

        // 1. WhatsApp Notifications (Twilio)
        sendBookingNotification(commonData).catch(console.error);
        sendNewBookingToProvider(business.phone, commonData).catch(console.error);

        // 2. Telegram Notifications
        // Если у бизнеса есть настроенный Telegram канал/чат (в будущем можно добавить поле telegramChatId в модель Business)
        // Пока отправляем, если передан chat_id клиента
        if (data.telegramChatId) {
            sendTelegramMessage(data.telegramChatId, formatClientConfirmationMessage(commonData)).catch(console.error);
        }

        // TODO: Отправлять уведомление админу в дефолтный чат, если настроено
        // const adminChatId = process.env.ADMIN_TELEGRAM_CHAT_ID;
        // if (adminChatId) {
        //    sendTelegramMessage(adminChatId, formatBookingMessage(commonData)).catch(console.error);
        // }

        res.status(201).json(booking);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error creating booking:', error);
        res.status(500).json({ error: 'Failed to create booking' });
    }
});

// ... остальные роуты (get, patch, delete) остаются без изменений ...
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

// Update booking status (requires auth)
router.patch('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { status } = updateBookingSchema.parse(req.body);

        const booking = await prisma.booking.update({
            where: { id: req.params.id, businessId: req.businessId },
            data: { status },
            include: { service: true, master: true },
        });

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

        await prisma.booking.delete({
            where: { id: req.params.id, businessId: req.businessId },
        });

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting booking:', error);
        res.status(500).json({ error: 'Failed to delete booking' });
    }
});

export default router;
