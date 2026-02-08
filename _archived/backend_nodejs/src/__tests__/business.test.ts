import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import prismaMock from '../__mocks__/prisma';

describe('Business Routes', () => {
    const mockBusiness = {
        id: 'business-1',
        slug: '77771234567',
        name: 'Test Business',
        description: 'Test Description',
        phone: '+77771234567',
        email: 'business@example.com',
        address: 'Test Address',
        createdAt: new Date(),
        updatedAt: new Date(),
        services: [],
        masters: [],
        schedules: [],
    };

    describe('GET /api/business/slug/:slug', () => {
        it('should return business by slug', async () => {
            prismaMock.business.findUnique.mockResolvedValue(mockBusiness as any);

            const response = await request(app)
                .get('/api/business/slug/77771234567');

            expect(response.status).toBe(200);
            expect(response.body.slug).toBe('77771234567');
            expect(response.body.name).toBe('Test Business');
        });

        it('should return 404 for non-existent business', async () => {
            prismaMock.business.findUnique.mockResolvedValue(null);

            const response = await request(app)
                .get('/api/business/slug/nonexistent');

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Business not found');
        });
    });

    describe('GET /api/business', () => {
        it('should return 401 without token', async () => {
            const response = await request(app)
                .get('/api/business');

            expect(response.status).toBe(401);
        });

        it('should return business info with valid token', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.business.findUnique.mockResolvedValue(mockBusiness as any);

            const response = await request(app)
                .get('/api/business')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body.name).toBe('Test Business');
        });
    });

    describe('PUT /api/business', () => {
        it('should update business info', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            const updatedBusiness = {
                ...mockBusiness,
                name: 'Updated Business',
            };

            prismaMock.business.update.mockResolvedValue(updatedBusiness as any);

            const response = await request(app)
                .put('/api/business')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Updated Business',
                    phone: '+77771234567',
                    email: 'updated@example.com',
                    address: 'Updated Address',
                });

            expect(response.status).toBe(200);
            expect(response.body.name).toBe('Updated Business');
        });

        it('should return 400 for invalid input', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            const response = await request(app)
                .put('/api/business')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: '',
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid input');
        });
    });
});
