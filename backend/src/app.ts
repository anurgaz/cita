import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import servicesRoutes from './routes/services.routes';
import mastersRoutes from './routes/masters.routes';
import bookingsRoutes from './routes/bookings.routes';
import scheduleRoutes from './routes/schedule.routes';
import businessRoutes from './routes/business.routes';
import superadminRoutes from './routes/superadmin.routes';
import rescheduleRoutes from './routes/reschedule.routes';
import analyticsRoutes from './routes/analytics.routes';
import locationRoutes from './routes/location.routes';
import categoriesRoutes from './routes/categories.routes';
import { initNotificationListeners } from './services/notification.service';

const app = express();

// Initialize event-driven notification listeners
initNotificationListeners();

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/masters', mastersRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/business', businessRoutes);
app.use('/api/superadmin', superadminRoutes);
app.use('/api/reschedule', rescheduleRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/categories', categoriesRoutes);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
    });
});

export default app;
