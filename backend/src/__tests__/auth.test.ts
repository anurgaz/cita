import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app';
import prismaMock from '../__mocks__/prisma';

describe('Auth Routes', () => {
    describe('POST /api/auth/login', () => {
        it('should return 400 for invalid input', async () => {
            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: 'invalid', password: '123' });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid input');
        });

        it('should return 401 for non-existent user', async () => {
            prismaMock.admin.findUnique.mockResolvedValue(null);

            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: 'test@example.com', password: 'password123' });

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Invalid credentials');
        });

        it('should return 401 for wrong password', async () => {
            const hashedPassword = await bcrypt.hash('correctpassword', 10);

            prismaMock.admin.findUnique.mockResolvedValue({
                id: '1',
                email: 'test@example.com',
                password: hashedPassword,
                name: 'Test User',
                businessId: 'business-1',
                createdAt: new Date(),
                updatedAt: new Date(),
                business: {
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
                }
            } as any);

            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: 'test@example.com', password: 'wrongpassword' });

            expect(response.status).toBe(401);
            expect(response.body.error).toBe('Invalid credentials');
        });

        it('should return token for valid credentials', async () => {
            const password = 'correctpassword';
            const hashedPassword = await bcrypt.hash(password, 10);

            prismaMock.admin.findUnique.mockResolvedValue({
                id: '1',
                email: 'test@example.com',
                password: hashedPassword,
                name: 'Test User',
                businessId: 'business-1',
                createdAt: new Date(),
                updatedAt: new Date(),
                business: {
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
                }
            } as any);

            const response = await request(app)
                .post('/api/auth/login')
                .send({ email: 'test@example.com', password });

            expect(response.status).toBe(200);
            expect(response.body.token).toBeDefined();
            expect(response.body.admin).toBeDefined();
            expect(response.body.admin.email).toBe('test@example.com');
        });
    });

    describe('POST /api/auth/register', () => {
        it('should return 400 for invalid input', async () => {
            const response = await request(app)
                .post('/api/auth/register')
                .send({ email: 'invalid' });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid input');
        });

        it('should return 400 if email already exists', async () => {
            prismaMock.admin.findUnique.mockResolvedValue({
                id: '1',
                email: 'test@example.com',
                password: 'hashed',
                name: 'Existing User',
                businessId: 'business-1',
                createdAt: new Date(),
                updatedAt: new Date(),
            });

            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'test@example.com',
                    password: 'password123',
                    name: 'New User',
                    phone: '+77771234567',
                    businessName: 'New Business',
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Email already registered');
        });

        it('should return 400 if phone already exists', async () => {
            prismaMock.admin.findUnique.mockResolvedValue(null);
            prismaMock.business.findUnique.mockResolvedValue({
                id: 'business-1',
                slug: '77771234567',
                name: 'Existing Business',
                description: null,
                phone: '+77771234567',
                email: 'existing@example.com',
                address: 'Address',
                telegramChatId: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            });

            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'new@example.com',
                    password: 'password123',
                    name: 'New User',
                    phone: '+77771234567',
                    businessName: 'New Business',
                });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Phone number already registered');
        });

        it('should successfully register a new user', async () => {
            prismaMock.admin.findUnique.mockResolvedValue(null);
            prismaMock.business.findUnique.mockResolvedValue(null);

            const mockBusiness = {
                id: 'new-business-id',
                slug: '77771234567',
                name: 'New Business',
                description: null,
                phone: '+77771234567',
                email: 'new@example.com',
                address: '',
                telegramChatId: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            const mockAdmin = {
                id: 'new-admin-id',
                email: 'new@example.com',
                password: 'hashed',
                name: 'New User',
                businessId: 'new-business-id',
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            prismaMock.$transaction.mockImplementation(async (callback: any) => {
                const tx = {
                    business: {
                        create: jest.fn().mockResolvedValue(mockBusiness),
                    },
                    schedule: {
                        createMany: jest.fn().mockResolvedValue({ count: 7 }),
                    },
                    admin: {
                        create: jest.fn().mockResolvedValue(mockAdmin),
                    },
                };
                return callback(tx);
            });

            const response = await request(app)
                .post('/api/auth/register')
                .send({
                    email: 'new@example.com',
                    password: 'password123',
                    name: 'New User',
                    phone: '+77771234567',
                    businessName: 'New Business',
                });

            expect(response.status).toBe(201);
            expect(response.body.token).toBeDefined();
            expect(response.body.admin).toBeDefined();
            expect(response.body.business).toBeDefined();
            expect(response.body.bookingUrl).toContain('cita.kz');
        });
    });

    describe('POST /api/auth/reset-password', () => {
        it('should return success message even for non-existent phone', async () => {
            prismaMock.business.findUnique.mockResolvedValue(null);

            const response = await request(app)
                .post('/api/auth/reset-password')
                .send({ phone: '+77771234567' });

            expect(response.status).toBe(200);
            expect(response.body.message).toContain('If the phone number is registered');
        });
    });
});
