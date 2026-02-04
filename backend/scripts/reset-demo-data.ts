
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const BUSINESS_SLUG = '7017221893';

const DEMO_MASTERS = [
    'Имя Фамильев',
    'Имя Фамильбек',
    'Имя Фамильулы',
    'Имя Фамильхон'
];

const DEMO_CATEGORIES = [
    { name: 'Категория A', services: ['Услуга A1', 'Услуга A2', 'Услуга A3'] },
    { name: 'Категория B', services: ['Услуга B1', 'Услуга B2', 'Услуга B3'] },
    { name: 'Категория C', services: ['Услуга C1', 'Услуга C2', 'Услуга C3'] },
];

async function main() {
    console.log(`🧹 Resetting data for business: ${BUSINESS_SLUG}...`);

    const business = await prisma.business.findUnique({
        where: { slug: BUSINESS_SLUG }
    });

    if (!business) {
        console.error(`❌ Business with slug ${BUSINESS_SLUG} not found`);
        process.exit(1);
    }

    const businessId = business.id;

    // 1. Delete all Bookings (to avoid FK constraints)
    // We assume it's safe to clear bookings for a "reset" request
    console.log('🗑️  Deleting existing bookings...');
    const deletedBookings = await prisma.booking.deleteMany({
        where: { businessId }
    });
    console.log(`   Deleted ${deletedBookings.count} bookings.`);

    // 1.1 Delete Schedules (Master and Business)
    console.log('🗑️  Deleting schedules...');
    await prisma.schedule.deleteMany({ where: { businessId } });

    // 2. Delete existing Services
    console.log('🗑️  Deleting services...');
    await prisma.service.deleteMany({
        where: { businessId }
    });

    // 3. Delete existing Categories
    console.log('🗑️  Deleting categories...');
    await prisma.category.deleteMany({
        where: { businessId }
    });

    // 4. Delete existing Masters
    console.log('🗑️  Deleting masters...');
    await prisma.master.deleteMany({
        where: { businessId }
    });

    // 5. Create new Masters
    console.log('👥 Creating new masters...');
    const newMasters = [];
    for (const name of DEMO_MASTERS) {
        const master = await prisma.master.create({
            data: {
                name,
                businessId
            }
        });
        newMasters.push(master);
    }
    console.log(`   Created ${newMasters.length} masters.`);

    // 6. Create Categories and Services
    console.log('📂 Creating categories and services...');

    for (const catData of DEMO_CATEGORIES) {
        // Create Category
        const category = await prisma.category.create({
            data: {
                name: catData.name,
                businessId
            }
        });

        // Create Services for this Category
        for (const serviceName of catData.services) {
            await prisma.service.create({
                data: {
                    name: serviceName,
                    price: 5000, // Default price
                    duration: 60, // Default duration
                    description: 'Описание услуги...',
                    businessId,
                    categoryId: category.id,
                    // Link to ALL masters for simplicity
                    masters: {
                        connect: newMasters.map(m => ({ id: m.id }))
                    }
                }
            });
        }
    }

    // 7. Create Default Schedule (Business Level)
    console.log('📅 Creating default schedule...');
    const weekDays = [1, 2, 3, 4, 5, 6, 0]; // Mon-Sun
    for (const day of weekDays) {
        await prisma.schedule.create({
            data: {
                dayOfWeek: day,
                startTime: '09:00',
                endTime: '18:00',
                breakStartTime: '13:00',
                breakEndTime: '14:00',
                isActive: true,
                businessId
            }
        });
    }

    console.log('✅ Demo data reset complete!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
