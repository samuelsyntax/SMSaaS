import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function checkConnection() {
    try {
        await prisma.$connect();
        console.log('Database connection successful.');
    } catch {
        console.error('Database connection failed. Check the configured URL and database availability.');
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
}

void checkConnection();
