import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';

const router = Router();

// Schema
const categorySchema = z.object({
    name: z.string().min(1),
});

// GET /categories - List all categories for the business
router.get('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const categories = await prisma.category.findMany({
            where: { businessId: req.businessId },
            orderBy: { name: 'asc' },
            include: {
                _count: {
                    select: { services: true }
                }
            }
        });

        res.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

// POST /categories - Create a new category
router.post('/', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { name } = categorySchema.parse(req.body);

        // Check for duplicates
        const existing = await prisma.category.findFirst({
            where: {
                businessId: req.businessId,
                name
            }
        });

        if (existing) {
            return res.status(400).json({ error: 'Category already exists' });
        }

        const category = await prisma.category.create({
            data: {
                name,
                businessId: req.businessId,
            }
        });

        res.status(201).json(category);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Error creating category:', error);
        res.status(500).json({ error: 'Failed to create category' });
    }
});

// PUT /categories/:id - Rename category
router.put('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { id } = req.params as { id: string };
        const { name } = categorySchema.parse(req.body);

        // Ensure category belongs to business
        const category = await prisma.category.findFirst({
            where: { id, businessId: req.businessId }
        });

        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }

        const updated = await prisma.category.update({
            where: { id },
            data: { name }
        });

        res.json(updated);
    } catch (error) {
        console.error('Error updating category:', error);
        res.status(500).json({ error: 'Failed to update category' });
    }
});

// DELETE /categories/:id - Delete category (services become uncategorized)
router.delete('/:id', authenticateToken, async (req: AuthRequest, res) => {
    try {
        if (!req.businessId) {
            return res.status(400).json({ error: 'No business associated' });
        }

        const { id } = req.params as { id: string };

        // Ensure category belongs to business
        const category = await prisma.category.findFirst({
            where: { id, businessId: req.businessId }
        });

        if (!category) {
            return res.status(404).json({ error: 'Category not found' });
        }

        // Just delete the category. Services will have categoryId set to NULL automatically due to onDelete: SetNull in schema
        await prisma.category.delete({
            where: { id }
        });

        res.status(204).send();
    } catch (error) {
        console.error('Error deleting category:', error);
        res.status(500).json({ error: 'Failed to delete category' });
    }
});

export default router;
