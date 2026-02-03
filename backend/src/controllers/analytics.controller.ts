
import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { startOfDay, startOfWeek, startOfMonth, subDays, subWeeks, subMonths } from 'date-fns';

export class AnalyticsController {
    // GET /api/analytics/:businessSlug
    async getAnalytics(req: Request, res: Response) {
        try {
            const { businessSlug } = req.params as { businessSlug: string };
            const period = (req.query.period as string) || 'week'; // day, week, month

            const business = await prisma.business.findUnique({
                where: { slug: businessSlug },
            });

            if (!business) {
                return res.status(404).json({ error: 'Business not found' });
            }


            // Check access rights
            // req.businessId is populated by authenticateToken middleware (AuthRequest)
            const requestBusinessId = (req as any).businessId;

            // If user has a businessId (is an admin), it MUST match the requested business
            if (requestBusinessId && requestBusinessId !== business.id) {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Determine date range
            const now = new Date();
            let startDate = subDays(now, 7); // Default

            if (period === 'day') {
                startDate = startOfDay(now);
            } else if (period === 'month') {
                startDate = subDays(now, 30);
            } else if (period === 'week') {
                startDate = subDays(now, 7);
            }


            // 1. Fetch raw data (bookings)
            // We only need confirmed bookings
            const bookings = await prisma.booking.findMany({
                where: {
                    businessId: business.id,
                    status: 'confirmed',
                    date: {
                        gte: startDate,
                        lte: now
                    }
                },
                include: {
                    service: true,
                    master: true,
                }
            });

            // 2. Metrics Calculation

            // Total Count
            const totalBookings = bookings.length;

            // Peak Hour
            const hourCounts = new Map<number, number>();
            bookings.forEach(b => {
                // b.time is string "HH:MM", extract HH
                const [hourStr] = b.time.split(':');
                const hour = parseInt(hourStr, 10);
                if (!isNaN(hour)) {
                    hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
                }
            });

            let peakHour: number | null = null;
            let maxCount = 0;
            hourCounts.forEach((count, hour) => {
                if (count > maxCount) {
                    maxCount = count;
                    peakHour = hour;
                }
            });


            // Top Services (Pie Chart)
            const serviceStats = new Map<string, { name: string, count: number }>();
            bookings.forEach(b => {
                const id = b.serviceId;
                const name = b.service?.name || 'Удалена';
                if (!serviceStats.has(id)) {
                    serviceStats.set(id, { name, count: 0 });
                }
                const stat = serviceStats.get(id)!;
                stat.count += 1;
            });
            const topServices = Array.from(serviceStats.values())
                .sort((a, b) => b.count - a.count);


            // Top Masters (Pie Chart)
            const masterStats = new Map<string, { name: string, count: number }>();
            bookings.forEach(b => {
                const id = b.masterId;
                const name = b.master?.name || 'Удалён';
                if (!masterStats.has(id)) {
                    masterStats.set(id, { name, count: 0 });
                }
                const stat = masterStats.get(id)!;
                stat.count += 1;
            });
            const topMasters = Array.from(masterStats.values())
                .sort((a, b) => b.count - a.count);


            // Graph Data (by period unit)
            // day -> per hour (or just total? Req says "day -> per hour")
            // week -> per day
            // month -> per day

            const graphDataMap = new Map<string, number>();

            if (period === 'day') {
                // Initialize hours 0-23
                for (let i = 0; i < 24; i++) {
                    graphDataMap.set(i.toString(), 0);
                }
                bookings.forEach(b => {
                    const [h] = b.time.split(':');
                    const hour = parseInt(h, 10);
                    const key = hour.toString();
                    graphDataMap.set(key, (graphDataMap.get(key) || 0) + 1);
                });
            } else {
                // By Date
                // Pre-fill dates
                let current = new Date(startDate);
                while (current <= now) {
                    const key = current.toLocaleDateString('ru-RU');
                    graphDataMap.set(key, 0);
                    current.setDate(current.getDate() + 1);
                }

                bookings.forEach(b => {
                    const key = new Date(b.date).toLocaleDateString('ru-RU');
                    if (graphDataMap.has(key)) {
                        graphDataMap.set(key, (graphDataMap.get(key) || 0) + 1);
                    }
                });
            }

            const graphData = Array.from(graphDataMap.entries()).map(([key, value]) => ({
                name: key,
                value
            }));


            res.json({
                period,
                totalBookings,
                peakHour,
                topServices,
                topMasters,
                graphData
            });

        } catch (error) {
            console.error('Analytics error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}
