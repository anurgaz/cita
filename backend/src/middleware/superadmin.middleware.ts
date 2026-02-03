import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface SuperAdminRequest extends Request {
    isSuperAdmin?: boolean;
}

export const authenticateSuperAdmin = (
    req: SuperAdminRequest,
    res: Response,
    next: NextFunction
) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    try {
        const secret = process.env.SUPERADMIN_JWT_SECRET;
        if (!secret) {
            return res.status(500).json({ error: 'Server configuration error' });
        }
        const decoded = jwt.verify(token, secret) as { isSuperAdmin: boolean };

        if (!decoded.isSuperAdmin) {
            return res.status(403).json({ error: 'Super admin access required' });
        }

        req.isSuperAdmin = true;
        next();
    } catch (error) {
        return res.status(403).json({ error: 'Invalid or expired token' });
    }
};
