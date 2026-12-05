import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const LIVE_ENABLED = process.env.RUN_LIVE_PG_TESTS === 'true';

/**
 * Live PostgreSQL Least-Privilege Verification Suite.
 * Run ONLY after PostgreSQL 16 is installed, 001_roles_and_privileges.sql is executed,
 * `prisma migrate deploy` is run as `projectkpi_migrator`, and 002_auditlog_immutability.sql is applied.
 *
 * Usage:
 *   RUN_LIVE_PG_TESTS=true DATABASE_URL="postgresql://projectkpi_app:...@localhost:5432/projectkpi_db?schema=public" npm test
 */
describe.skipIf(!LIVE_ENABLED)('Live PostgreSQL Least-Privilege & Schema Verification', () => {
  let appPrisma: PrismaClient;

  beforeAll(async () => {
    appPrisma = new PrismaClient();
    await appPrisma.$connect();
  });

  afterAll(async () => {
    await appPrisma.$disconnect();
  });

  it('prevents runtime role (projectkpi_app) from executing CREATE, ALTER, or DROP DDL', async () => {
    await expect(appPrisma.$executeRawUnsafe('CREATE TABLE illegal_table (id INT)')).rejects.toThrow();
    await expect(appPrisma.$executeRawUnsafe('ALTER TABLE "Project" ADD COLUMN illegal_col TEXT')).rejects.toThrow();
    await expect(appPrisma.$executeRawUnsafe('DROP TABLE "Alert"')).rejects.toThrow();
  });

  it('prevents runtime role (projectkpi_app) from updating or deleting AuditLog rows', async () => {
    await expect(appPrisma.$executeRawUnsafe('UPDATE "AuditLog" SET "entityType" = \'Tampered\'')).rejects.toThrow();
    await expect(appPrisma.$executeRawUnsafe('DELETE FROM "AuditLog"')).rejects.toThrow();
  });

  it('allows runtime role (projectkpi_app) to execute SELECT 1 and normal queries', async () => {
    const res = await appPrisma.$queryRaw`SELECT 1 AS ok`;
    expect(res).toBeDefined();
  });
});
