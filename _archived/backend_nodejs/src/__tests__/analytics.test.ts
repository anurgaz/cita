
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import prismaMock from '../__mocks__/prisma';

describe('Analytics Routes', () => {
    const mockBusiness = {
        id: 'business-1',
        slug: '77771234567',
        name: 'Test Business',
        description: null,
        phone: '+77771234567',
        email: 'business@example.com',
        address: 'Test Address',
        telegramChatId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    const mockService = {
        id: 'service-1',
        name: 'Haircut',
        duration: 60,
        price: 5000,
        businessId: 'business-1',
    };

    const mockMaster = {
        id: 'master-1',
        name: 'John Doe',
        businessId: 'business-1',
        photo: null // Adding photo null to match type
    };

    describe('GET /api/analytics/:businessSlug', () => {
        it('should return 401 without token', async () => {
            const response = await request(app)
                .get('/api/analytics/77771234567');
            expect(response.status).toBe(401);
        });

        it('should return analytics data', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'test-secret',
                { expiresIn: '1h' }
            );

            prismaMock.business.findUnique.mockResolvedValue(mockBusiness);

            // Mock bookings for stats
            // 2 Bookings: one at 10:00, one at 10:00 (peak hour 10)
            const mockBookings = [
                {
                    id: 'b1',
                    date: new Date(),
                    time: '10:00',
                    status: 'confirmed',
                    serviceId: 'service-1',
                    masterId: 'master-1',
                    price: 5000,
                    service: mockService,
                    master: mockMaster,
                    businessId: 'business-1'
                },
                {
                    id: 'b2',
                    date: new Date(),
                    time: '10:00',
                    status: 'confirmed',
                    serviceId: 'service-1',
                    masterId: 'master-1',
                    price: 5000,
                    service: mockService,
                    master: mockMaster,
                    businessId: 'business-1'
                }
            ];

            // Prisma mock return needs 'as any' often due to deep relations
            prismaMock.booking.findMany.mockResolvedValue(mockBookings as any);

            const response = await request(app)
                .get('/api/analytics/77771234567?period=day')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body.totalBookings).toBe(2);
            expect(response.body.peakHour).toBe(10);
            expect(response.body.topServices).toHaveLength(1);
            expect(response.body.topServices[0].name).toBe('Haircut');
        });

        it('should return 403 for wrong business access', async () => {
            const token = jwt.sign(
                { userId: 'admin-2', businessId: 'business-2' }, // Different business
                process.env.JWT_SECRET || 'test-secret',
                { expiresIn: '1h' }
            );

            prismaMock.business.findUnique.mockResolvedValue(mockBusiness);

            const response = await request(app)
                .get('/api/analytics/77771234567')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(403);
        });
    });
});
