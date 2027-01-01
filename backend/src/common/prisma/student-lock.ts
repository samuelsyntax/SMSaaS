import { Prisma } from '@prisma/client';

// Coordinate billing, enrollment and registration writes for the same student.
export async function lockStudent(tx: Prisma.TransactionClient, studentId: string) {
    await tx.$queryRaw`SELECT "id" FROM "students" WHERE "id" = ${studentId} FOR UPDATE`;
}
