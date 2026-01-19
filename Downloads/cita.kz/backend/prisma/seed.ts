import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seeding...');

    // Создаем slug из номера телефона
    const demoPhone = '77771234567';

    // Проверяем, существует ли бизнес
    let business = await prisma.business.findUnique({ where: { slug: demoPhone } });

    if (!business) {
        // Создаем демо бизнес
        business = await prisma.business.create({
            data: {
                slug: demoPhone,
                name: 'Салон красоты "Cita"',
                description: 'Лучший салон красоты в городе',
                phone: '+7 (777) 123-45-67',
                email: 'info@cita.kz',
                address: 'г. Алматы, ул. Абая 150',
            },
        });
        console.log('✅ Business created:', business.name);
        console.log('   🔗 Booking URL: https://cita.kz/' + business.slug);
    } else {
        console.log('✅ Business exists:', business.name);
    }

    // Создаем администратора
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const admin = await prisma.admin.upsert({
        where: { email: 'admin@cita.kz' },
        update: { businessId: business.id },
        create: {
            email: 'admin@cita.kz',
            password: hashedPassword,
            name: 'Администратор',
            businessId: business.id,
        },
    });
    console.log('✅ Admin created:', admin.email);

    // Создаем услуги
    const servicesData = [
        { name: 'Стрижка женская', duration: 60, price: 5000, description: 'Профессиональная стрижка для женщин' },
        { name: 'Стрижка мужская', duration: 30, price: 3000, description: 'Классическая мужская стрижка' },
        { name: 'Окрашивание', duration: 120, price: 15000, description: 'Окрашивание волос профессиональными красками' },
        { name: 'Маникюр', duration: 60, price: 4000, description: 'Классический маникюр с покрытием' },
        { name: 'Педикюр', duration: 90, price: 6000, description: 'Классический педикюр' },
    ];

    const services = [];
    for (const data of servicesData) {
        const service = await prisma.service.upsert({
            where: { id: `seed-service-${data.name}` },
            update: {},
            create: {
                id: `seed-service-${data.name}`,
                ...data,
                businessId: business.id,
            },
        });
        services.push(service);
    }
    console.log('✅ Services created:', services.length);

    // Создаем мастеров
    const mastersData = [
        { name: 'Айгерим Сейтова', serviceIndexes: [0, 2] },
        { name: 'Данияр Жумабаев', serviceIndexes: [1] },
        { name: 'Алина Нурланова', serviceIndexes: [3, 4] },
    ];

    for (const data of mastersData) {
        await prisma.master.upsert({
            where: { id: `seed-master-${data.name}` },
            update: {},
            create: {
                id: `seed-master-${data.name}`,
                name: data.name,
                businessId: business.id,
                services: {
                    connect: data.serviceIndexes.map((i) => ({ id: services[i].id })),
                },
            },
        });
    }
    console.log('✅ Masters created:', mastersData.length);

    // Создаем расписание (Пн-Пт: 9:00-18:00, Сб: 10:00-16:00)
    const scheduleData = [
        { dayOfWeek: 0, startTime: '00:00', endTime: '00:00', isActive: false },
        { dayOfWeek: 1, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 2, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 3, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 4, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 5, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 6, startTime: '10:00', endTime: '16:00', isActive: true },
    ];

    for (const data of scheduleData) {
        await prisma.schedule.upsert({
            where: { businessId_dayOfWeek: { businessId: business.id, dayOfWeek: data.dayOfWeek } },
            update: data,
            create: { ...data, businessId: business.id },
        });
    }
    console.log('✅ Schedule created: 7 days');

    console.log('🎉 Seeding completed successfully!');
    console.log('');
    console.log('📋 Demo credentials:');
    console.log('   Email: admin@cita.kz');
    console.log('   Password: admin123');
    console.log('   Booking URL: https://cita.kz/' + business.slug);
}

main()
    .catch((e) => {
        console.error('❌ Error during seeding:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
