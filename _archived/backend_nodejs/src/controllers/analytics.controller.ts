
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

            // Total Count & Revenue
            const totalBookings = bookings.length;
            let totalRevenue = 0;

            // Peak Hour
            const hourCounts = new Map<number, number>();

            // Graph Data Maps
            const graphDataMap = new Map<string, number>(); // Date/Hour -> Revenue amount

            // Initialize Graph Data Keys (Pre-fill with 0)
            if (period === 'day') {
                for (let i = 0; i < 24; i++) {
                    graphDataMap.set(i.toString(), 0);
                }
            } else {
                let current = new Date(startDate);
                while (current <= now) {
                    const key = current.toLocaleDateString('ru-RU');
                    graphDataMap.set(key, 0);
                    current.setDate(current.getDate() + 1);
                }
            }

            // Top Services & Masters
            const serviceStats = new Map<string, { name: string, count: number }>();
            const masterStats = new Map<string, { name: string, count: number, amount: number }>();

            bookings.forEach(b => {
                const price = b.service?.price || 0;
                totalRevenue += price;

                // Peak Hour
                const [hourStr] = b.time.split(':');
                const hour = parseInt(hourStr, 10);
                if (!isNaN(hour)) {
                    hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
                }

                // Graph Data (Revenue over time)
                let graphKey = '';
                if (period === 'day') {
                    graphKey = hour.toString();
                } else {
                    graphKey = new Date(b.date).toLocaleDateString('ru-RU');
                }

                if (graphDataMap.has(graphKey)) { // Only track if within range/initialized
                    graphDataMap.set(graphKey, (graphDataMap.get(graphKey) || 0) + price);
                } else if (period !== 'day') {
                    // Fallback for edge cases with dates
                    graphDataMap.set(graphKey, (graphDataMap.get(graphKey) || 0) + price);
                }


                // Services
                const sId = b.serviceId;
                const sName = b.service?.name || 'Удалена';
                if (!serviceStats.has(sId)) {
                    serviceStats.set(sId, { name: sName, count: 0 });
                }
                serviceStats.get(sId)!.count += 1;

                // Masters
                const mId = b.masterId;
                const mName = b.master?.name || 'Удалён';
                if (!masterStats.has(mId)) {
                    masterStats.set(mId, { name: mName, count: 0, amount: 0 });
                }
                const mStat = masterStats.get(mId)!;
                mStat.count += 1;
                mStat.amount += price;
            });

            // Peak Hour Result
            let peakHour: number | null = null;
            let maxCount = 0;
            hourCounts.forEach((count, hour) => {
                if (count > maxCount) {
                    maxCount = count;
                    peakHour = hour;
                }
            });

            // Average Check
            const avgCheck = totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0;

            // Arrays
            const topServices = Array.from(serviceStats.values())
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            const topMasters = Array.from(masterStats.values())
                .sort((a, b) => b.amount - a.amount) // Sort by revenue
                .slice(0, 5);

            const graphData = Array.from(graphDataMap.entries()).map(([key, value]) => ({
                date: key, // Frontend expects 'date' for XAxis
                amount: value // Frontend expects 'amount' for Bar
            }));


            res.json({
                period,
                totalBookings,
                totalRevenue,
                avgCheck,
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
