import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { authAPI, servicesAPI, mastersAPI, bookingsAPI, scheduleAPI, businessAPI } from '../services/api';

describe('API Service', () => {
    const mockFetch = vi.fn();
    const originalFetch = global.fetch;

    beforeEach(() => {
        global.fetch = mockFetch;
        localStorage.clear();
    });

    afterEach(() => {
        global.fetch = originalFetch;
        vi.clearAllMocks();
    });

    describe('authAPI', () => {
        it('should login and store token', async () => {
            const mockResponse = {
                token: 'test-token',
                admin: { id: '1', email: 'test@example.com', name: 'Test', business_id: '1' }
            };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            // Second call for user context
            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve({
                    id: '1',
                    name: 'Test Business',
                    slug: 'test-business',
                    email: 'test@example.com'
                }),
            });

            const result = await authAPI.login('test@example.com', 'password');

            expect(result.token).toBe('test-token');
            expect(localStorage.getItem('auth_token')).toBe('test-token');
        });

        it('should throw error on failed login', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: false,
                status: 401,
                json: () => Promise.resolve({ detail: 'Invalid credentials' }),
            });

            await expect(authAPI.login('test@example.com', 'wrong')).rejects.toThrow('Invalid credentials');
        });

        it('should logout and remove token', () => {
            localStorage.setItem('auth_token', 'test-token');
            authAPI.logout();
            expect(localStorage.getItem('auth_token')).toBeNull();
        });
    });

    describe('servicesAPI', () => {
        it('should get all services', async () => {
            const mockServices = [
                { id: '1', name: 'Haircut', duration: 60, price: 5000 },
            ];

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockServices),
            });

            const result = await servicesAPI.getAll();
            expect(result).toEqual(mockServices);
        });

        it('should create a service', async () => {
            const newService = { name: 'New Service', duration: 30, price: 3000 };
            const mockResponse = { id: '2', ...newService };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            const result = await servicesAPI.create(newService);
            expect(result.id).toBe('2');
            expect(result.name).toBe('New Service');
        });

        it('should update a service', async () => {
            const updatedService = { name: 'Updated', duration: 45, price: 4000 };
            const mockResponse = { id: '1', ...updatedService };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            const result = await servicesAPI.update('1', updatedService);
            expect(result.name).toBe('Updated');
        });

        it('should delete a service', async () => {
            mockFetch.mockResolvedValueOnce({
                ok: true,
                status: 204,
                json: () => Promise.resolve(null),
            });

            await expect(servicesAPI.delete('1')).resolves.toBeNull();
        });
    });

    describe('mastersAPI', () => {
        it('should get all masters', async () => {
            const mockMasters = [
                { id: '1', name: 'John Doe', services: [] },
            ];

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockMasters),
            });

            const result = await mastersAPI.getAll();
            expect(result).toEqual(mockMasters);
        });

        it('should create a master', async () => {
            const newMaster = { name: 'Jane Doe', serviceIds: ['1'] };
            const mockResponse = { id: '2', name: 'Jane Doe', services: [] };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            const result = await mastersAPI.create(newMaster);
            expect(result.name).toBe('Jane Doe');
        });
    });

    describe('bookingsAPI', () => {
        it('should get all bookings', async () => {
            const mockBookings = [
                {
                    id: '1',
                    firstName: 'Client',
                    phone: '+77771234567',
                    date: new Date(),
                    time: '10:00',
                    status: 'pending',
                    service: { id: '1', name: 'Haircut', duration: 60, price: 5000 },
                    master: { id: '1', name: 'John', services: [] },
                },
            ];

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockBookings),
            });

            const result = await bookingsAPI.getAll();
            expect(result).toHaveLength(1);
            expect(result[0].firstName).toBe('Client');
        });

        it('should update booking status', async () => {
            const mockResponse = {
                id: '1',
                status: 'confirmed',
            };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            const result = await bookingsAPI.updateStatus('1', 'confirmed');
            expect(result.status).toBe('confirmed');
        });
    });

    describe('scheduleAPI', () => {
        it('should get all schedules', async () => {
            const mockSchedule = [
                { id: '1', dayOfWeek: 1, startTime: '09:00', endTime: '18:00', isActive: true },
            ];

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockSchedule),
            });

            const result = await scheduleAPI.getAll();
            expect(result).toHaveLength(1);
            expect(result[0].dayOfWeek).toBe(1);
        });

        it('should update schedule', async () => {
            const updatedSchedule = { dayOfWeek: 1, startTime: '10:00', endTime: '19:00', isActive: true };
            const mockResponse = { id: '1', ...updatedSchedule };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            const result = await scheduleAPI.update('1', updatedSchedule);
            expect(result.startTime).toBe('10:00');
        });
    });

    describe('businessAPI', () => {
        it('should get business info', async () => {
            const mockBusiness = {
                id: '1',
                name: 'Test Business',
                phone: '+77771234567',
                email: 'test@example.com',
                address: 'Test Address',
            };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockBusiness),
            });

            const result = await businessAPI.get();
            expect(result.name).toBe('Test Business');
        });

        it('should update business info', async () => {
            const updatedBusiness = {
                name: 'Updated Business',
                phone: '+77771234567',
                email: 'updated@example.com',
                address: 'Updated Address',
            };
            const mockResponse = { id: '1', ...updatedBusiness };

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve(mockResponse),
            });

            const result = await businessAPI.update(updatedBusiness);
            expect(result.name).toBe('Updated Business');
        });
    });

    describe('Authorization header', () => {
        it('should include auth token in requests', async () => {
            localStorage.setItem('auth_token', 'my-token');

            mockFetch.mockResolvedValueOnce({
                ok: true,
                json: () => Promise.resolve([]),
            });

            await servicesAPI.getAll();

            expect(mockFetch).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    headers: expect.objectContaining({
                        Authorization: 'Bearer my-token',
                    }),
                }),
            );
        });
    });
});
