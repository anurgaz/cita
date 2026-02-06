import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import prismaMock from '../__mocks__/prisma';

describe('Services Routes', () => {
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
        createdAt: new Date(),
        updatedAt: new Date(),
        masters: [],
        categoryId: null,
    };

    describe('GET /api/services/business/:slug', () => {
        it('should return services by business slug', async () => {
            prismaMock.business.findUnique.mockResolvedValue(mockBusiness);
            prismaMock.service.findMany.mockResolvedValue([mockService] as any);

            const response = await request(app)
                .get('/api/services/business/77771234567');

            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(1);
            expect(response.body[0].name).toBe('Haircut');
        });

        it('should return 404 for non-existent business', async () => {
            prismaMock.business.findUnique.mockResolvedValue(null);

            const response = await request(app)
                .get('/api/services/business/nonexistent');

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Business not found');
        });
    });

    describe('GET /api/services', () => {
        it('should return 401 without token', async () => {
            const response = await request(app)
                .get('/api/services');

            expect(response.status).toBe(401);
        });

        it('should return services with valid token', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.service.findMany.mockResolvedValue([mockService] as any);

            const response = await request(app)
                .get('/api/services')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(1);
        });
    });

    describe('POST /api/services', () => {
        it('should create a new service', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.service.create.mockResolvedValue(mockService);

            const response = await request(app)
                .post('/api/services')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Haircut',
                    duration: 60,
                    price: 5000,
                    description: 'Standard haircut',
                });

            expect(response.status).toBe(201);
            expect(response.body.name).toBe('Haircut');
        });

        it('should return 400 for invalid input', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            const response = await request(app)
                .post('/api/services')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: '',
                    duration: -1,
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid input');
        });

        // Specific User Scenario Test
        it('should create service "Нокаут" with master assignment (User Scenario)', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            const mockMaster = { id: 'master-1', name: 'Головкин' };
            const mockServiceWithMaster = {
                ...mockService,
                name: 'Нокаут',
                masters: [mockMaster]
            };

            prismaMock.service.create.mockResolvedValue(mockServiceWithMaster as any);

            const response = await request(app)
                .post('/api/services')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Нокаут',
                    duration: 30,
                    price: 1000,
                    masterIds: ['master-1']
                });

            expect(response.status).toBe(201);
            expect(response.body.name).toBe('Нокаут');
            expect(response.body.masters).toHaveLength(1);
            expect(response.body.masters[0].name).toBe('Головкин');
        });
    });

    describe('PUT /api/services/:id', () => {
        it('should update a service', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.service.findFirst.mockResolvedValue(mockService);
            prismaMock.service.update.mockResolvedValue({
                ...mockService,
                name: 'Updated Haircut',
            });

            const response = await request(app)
                .put('/api/services/service-1')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Updated Haircut',
                    duration: 60,
                    price: 6000,
                });

            expect(response.status).toBe(200);
            expect(response.body.name).toBe('Updated Haircut');
        });

        it('should return 404 for non-existent service', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.service.findFirst.mockResolvedValue(null);

            const response = await request(app)
                .put('/api/services/nonexistent')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    name: 'Updated Haircut',
                    duration: 60,
                    price: 6000,
                });

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Service not found');
        });
    });

    describe('DELETE /api/services/:id', () => {
        it('should delete a service', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.service.findFirst.mockResolvedValue(mockService);
            prismaMock.service.delete.mockResolvedValue(mockService);

            const response = await request(app)
                .delete('/api/services/service-1')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(204);
        });

        it('should return 404 for non-existent service', async () => {
            const token = jwt.sign(
                { userId: 'admin-1', businessId: 'business-1' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            prismaMock.service.findFirst.mockResolvedValue(null);

            const response = await request(app)
                .delete('/api/services/nonexistent')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Service not found');
        });
    });
});
