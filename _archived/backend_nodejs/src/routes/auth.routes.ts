import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { z } from 'zod';
import { sendPasswordReset } from '../services/whatsapp.service';

const router = Router();

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
});

const serviceInputSchema = z.object({
    name: z.string().min(1),
    description: z.string().optional().default(''),
    duration: z.number().positive(),
    price: z.number().nonnegative(),
    executors: z.array(z.string()).optional().default([]),
});

const masterInputSchema = z.object({
    name: z.string().min(1),
    specialties: z.array(z.string()).optional().default([]),
});

const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(1),
    phone: z.string().min(10), // номер телефона станет slug
    businessName: z.string().min(1),
    address: z.string().optional(),
    // Optional services and masters to create during registration
    services: z.array(serviceInputSchema).optional().default([]),
    masters: z.array(masterInputSchema).optional().default([]),
});

const resetPasswordSchema = z.object({
    phone: z.string().min(10),
});

// Функция для создания slug из номера телефона
function phoneToSlug(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    // Убираем код страны (первую 7) для казахстанских номеров: 77017221893 → 7017221893
    if (digits.length === 11 && digits.startsWith('7')) {
        return digits.substring(1);
    }
    return digits;
}

// Генерация случайного пароля
function generatePassword(length: number = 8): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
}

// Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = loginSchema.parse(req.body);

        const admin = await prisma.admin.findUnique({
            where: { email },
            include: { business: true },
        });

        if (!admin) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValidPassword = await bcrypt.compare(password, admin.password);

        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error('JWT_SECRET environment variable is required');
        const token = jwt.sign(
            { userId: admin.id, businessId: admin.businessId },
            secret,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            admin: {
                id: admin.id,
                email: admin.email,
                name: admin.name,
                businessId: admin.businessId,
                businessSlug: admin.business?.slug,
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Register new provider
router.post('/register', async (req, res) => {
    try {
        const { email, password, name, phone, businessName, address, services, masters } = registerSchema.parse(req.body);

        // Проверяем, что email не занят
        const existingAdmin = await prisma.admin.findUnique({ where: { email } });
        if (existingAdmin) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        // Создаем slug из номера телефона
        const slug = phoneToSlug(phone);

        // Проверяем, что slug не занят
        const existingBusiness = await prisma.business.findUnique({ where: { slug } });
        if (existingBusiness) {
            return res.status(400).json({ error: 'Phone number already registered' });
        }

        // Хэшируем пароль
        const hashedPassword = await bcrypt.hash(password, 10);

        // Создаем бизнес и админа в транзакции
        const result = await prisma.$transaction(async (tx) => {
            // Создаем бизнес
            const business = await tx.business.create({
                data: {
                    slug,
                    name: businessName,
                    phone,
                    email,
                    address: address || '',
                },
            });

            // Создаем расписание по умолчанию (Пн-Пт: 9:00-18:00)
            const scheduleData = [
                { dayOfWeek: 0, startTime: '00:00', endTime: '00:00', isActive: false, businessId: business.id },
                { dayOfWeek: 1, startTime: '09:00', endTime: '18:00', isActive: true, businessId: business.id },
                { dayOfWeek: 2, startTime: '09:00', endTime: '18:00', isActive: true, businessId: business.id },
                { dayOfWeek: 3, startTime: '09:00', endTime: '18:00', isActive: true, businessId: business.id },
                { dayOfWeek: 4, startTime: '09:00', endTime: '18:00', isActive: true, businessId: business.id },
                { dayOfWeek: 5, startTime: '09:00', endTime: '18:00', isActive: true, businessId: business.id },
                { dayOfWeek: 6, startTime: '10:00', endTime: '16:00', isActive: true, businessId: business.id },
            ];

            await tx.schedule.createMany({ data: scheduleData });

            // Создаем админа
            const admin = await tx.admin.create({
                data: {
                    email,
                    password: hashedPassword,
                    name,
                    businessId: business.id,
                },
            });

            // Создаем мастеров если они указаны
            const createdMasters: { id: string; name: string }[] = [];
            if (masters && masters.length > 0) {
                for (const masterData of masters) {
                    const master = await tx.master.create({
                        data: {
                            name: masterData.name,
                            businessId: business.id,
                        },
                    });
                    createdMasters.push({ id: master.id, name: master.name });
                }
            }

            // Создаем услуги если они указаны
            if (services && services.length > 0) {
                for (const serviceData of services) {
                    // Find master IDs by name from executors
                    const masterIds = serviceData.executors
                        .map(executorName => createdMasters.find(m => m.name === executorName)?.id)
                        .filter((id): id is string => !!id);

                    await tx.service.create({
                        data: {
                            name: serviceData.name,
                            description: serviceData.description || '',
                            duration: serviceData.duration,
                            price: serviceData.price,
                            businessId: business.id,
                            masters: masterIds.length > 0 ? {
                                connect: masterIds.map(id => ({ id }))
                            } : undefined,
                        },
                    });
                }
            }

            return { business, admin, mastersCount: createdMasters.length, servicesCount: services?.length || 0 };
        });

        // Создаем токен
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error('JWT_SECRET environment variable is required');
        const token = jwt.sign(
            { userId: result.admin.id, businessId: result.business.id },
            secret,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            token,
            admin: {
                id: result.admin.id,
                email: result.admin.email,
                name: result.admin.name,
                businessId: result.business.id,
                businessSlug: result.business.slug,
            },
            business: {
                id: result.business.id,
                slug: result.business.slug,
                name: result.business.name,
            },
            // URL для клиентов
            bookingUrl: `https://cita.kz/${result.business.slug}`,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Reset password - отправляет новый пароль на WhatsApp
router.post('/reset-password', async (req, res) => {
    try {
        const { phone } = resetPasswordSchema.parse(req.body);
        const slug = phoneToSlug(phone);

        // Находим бизнес по slug (номеру телефона)
        const business = await prisma.business.findUnique({
            where: { slug },
            include: { admins: true },
        });

        if (!business || business.admins.length === 0) {
            // Для безопасности не говорим, что номер не найден
            return res.json({ message: 'If the phone number is registered, you will receive a new password via WhatsApp' });
        }

        // Генерируем новый пароль
        const newPassword = generatePassword(8);
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Обновляем пароль первого админа
        await prisma.admin.update({
            where: { id: business.admins[0].id },
            data: { password: hashedPassword },
        });

        // Отправляем новый пароль в WhatsApp
        await sendPasswordReset({
            phone: business.phone,
            newPassword,
            businessName: business.name,
        });

        console.log(`Password reset for ${business.name}: ${newPassword}`);

        res.json({ message: 'If the phone number is registered, you will receive a new password via WhatsApp' });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Password reset error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;

