import request from 'supertest';
import app from '../app';

describe('Health Check', () => {
    it('should return status ok', async () => {
        const response = await request(app).get('/health');

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('ok');
        expect(response.body.timestamp).toBeDefined();
    });
});

describe('404 Handler', () => {
    it('should return 404 for unknown routes', async () => {
        const response = await request(app).get('/unknown-route');

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('Route not found');
    });
});
