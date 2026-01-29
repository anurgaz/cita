import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import prismaMock from '../__mocks__/prisma';

describe('Bookings Routes', () => {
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
        description: 'Standard haircut',
        businessId: 'business-1',
    };

    const mockMaster = {
        id: 'master-1',
        name: 'John Doe',
        businessId: 'business-1',
    };

    const mockBooking = {
        id: 'booking-1',
        firstName: 'Client',
        phone: '+77779876543',
        notes: 'Test notes',
        date: new Date('2024-12-25'),
        time: '10:00',
        status: 'pending',
        businessId: 'business-1',
        serviceId: 'service-1',
        masterId: 'master-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        service: mockService,
        master: mockMaster,
        business: mockBusiness,
    };

    describe('GET /api/bookings/business/:slug/slots', () => {
        it('should return busy slots for a date', async () => {
            prismaMock.business.findUnique.mockResolvedValue(mockBusiness);
            prismaMock.master.findMany.mockResolvedValue([mockMaster] as any);
            prismaMock.booking.findMany.mockResolvedValue([
                {
                    masterId: 'master-1',
                    time: '10:00',
                    service: { duration: 60 },
                },
            ] as any);

            const response = await request(app)
                .get('/api/bookings/business/77771234567/slots?date=2024-12-25');

            expect(response.status).toBe(200);
            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body).toContain('10:00');
        });

        it('should return 400 without date parameter', async () => {
            const response = await request(app)
                .get('/api/bookings/business/77771234567/slots');

            expect(response.status).toBe(400);
            expect(response.body.error).toContain('Date parameter is required');
        });

        it('should return 404 for non-existent business', async () => {
            prismaMock.business.findUnique.mockResolvedValue(null);

            const response = await request(app)
                .get('/api/bookings/business/nonexistent/slots?date=2024-12-25');

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Business not found');
        });
    });

    describe('POST /api/bookings/business/:slug', () => {
        it('should create a new booking', async () => {
            prismaMock.business.findUnique.mockResolvedValue(mockBusiness);
            prismaMock.booking.create.mockResolvedValue(mockBooking as any);

            const response = await request(app)
                .post('/api/bookings/business/77771234567')
                .send({
                    firstName: 'Client',
                    phone: '+77779876543',
                    notes: 'Test notes',
                    date: '2024-12-25',
                    time: '10:00',
                    serviceId: 'service-1',
                    masterId: 'master-1',
                });

            expect(response.status).toBe(201);
            expect(response.body.firstName).toBe('Client');
        });

        it('should return 400 for invalid input', async () => {
            prismaMock.business.findUnique.mockResolvedValue(mockBusiness);

            const response = await request(app)
                .post('/api/bookings/business/77771234567')
                .send({
                    firstName: '',
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid input');
        });

        it('should return 404 for non-existent business', async () => {
            prismaMock.business.findUnique.mockResolvedValue(null);

            const response = await request(app)
                .post('/api/bookings/business/nonexistent')
                .send({
                    firstName: 'Client',
                    phone: '+77779876543',
                    date: '2024-12-25',
                    time: '10:00',
                    serviceId: 'service-1',
                    masterId: 'master-1',
                });

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Business not found');
        });
    });

    describe('GET /api/bookings', () => {
        it('should return 401 without token', async () => {
            const response = await request(app)
                .get('/api/bookings');

            expect(response.status).toBe(401);
        });

        it('should return bookings with valid token', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.booking.findMany.mockResolvedValue([mockBooking] as any);

            const response = await request(app)
                .get('/api/bookings')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(1);
        });
    });

    describe('PATCH /api/bookings/:id', () => {
        it('should update booking status', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.booking.findFirst.mockResolvedValue(mockBooking as any);
            prismaMock.booking.update.mockResolvedValue({
                ...mockBooking,
                status: 'confirmed',
            } as any);

            const response = await request(app)
                .patch('/api/bookings/booking-1')
                .set('Authorization', `Bearer ${token}`)
                .send({ status: 'confirmed' });

            expect(response.status).toBe(200);
            expect(response.body.status).toBe('confirmed');
        });

        it('should return 404 for non-existent booking', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.booking.findFirst.mockResolvedValue(null);

            const response = await request(app)
                .patch('/api/bookings/nonexistent')
                .set('Authorization', `Bearer ${token}`)
                .send({ status: 'confirmed' });

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Booking not found');
        });

        it('should return 400 for invalid status', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            const response = await request(app)
                .patch('/api/bookings/booking-1')
                .set('Authorization', `Bearer ${token}`)
                .send({ status: 'invalid-status' });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid input');
        });
    });

    describe('DELETE /api/bookings/:id', () => {
        it('should delete a booking', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.booking.findFirst.mockResolvedValue(mockBooking as any);
            prismaMock.booking.delete.mockResolvedValue(mockBooking as any);

            const response = await request(app)
                .delete('/api/bookings/booking-1')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(204);
        });

        it('should return 404 for non-existent booking', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.booking.findFirst.mockResolvedValue(null);

            const response = await request(app)
                .delete('/api/bookings/nonexistent')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Booking not found');
        });
    });
});
