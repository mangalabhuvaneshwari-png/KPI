import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

/**
 * Secure Initial Administrator Provisioning Script (Stage 4).
 * Reads credentials strictly from environment variables—never hardcoded.
 * Usage:
 *   INITIAL_ORG_NAME="AI SAMRAT" \
 *   INITIAL_ORG_SLUG="ai-samrat" \
 *   INITIAL_ADMIN_NAME="Admin" \
 *   INITIAL_ADMIN_EMAIL="admin@company.com" \
 *   INITIAL_ADMIN_PASSWORD="<StrongPassword12+Chars>" \
 *   npx tsx src/scripts/provision-admin.ts
 */
async function main() {
  const orgName = process.env.INITIAL_ORG_NAME?.trim();
  const orgSlug = process.env.INITIAL_ORG_SLUG?.trim().toLowerCase();
  const adminName = process.env.INITIAL_ADMIN_NAME?.trim();
  const adminEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;

  if (!orgName || !orgSlug || !adminName || !adminEmail || !adminPassword) {
    throw new Error(
      'Missing required env vars: INITIAL_ORG_NAME, INITIAL_ORG_SLUG, INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_PASSWORD'
    );
  }

  if (
    adminPassword.length < 12 ||
    !/[A-Z]/.test(adminPassword) ||
    !/[a-z]/.test(adminPassword) ||
    !/[0-9]/.test(adminPassword) ||
    !/[^A-Za-z0-9]/.test(adminPassword)
  ) {
    throw new Error(
      'INITIAL_ADMIN_PASSWORD must be >= 12 characters and include uppercase, lowercase, number, and special character.'
    );
  }

  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(async (tx) => {
      let org = await tx.organization.findUnique({ where: { slug: orgSlug } });
      if (!org) {
        org = await tx.organization.create({
          data: {
            name: orgName,
            slug: orgSlug,
            companySettings: {
              create: { currencyCode: 'INR', currencySymbol: '₹' },
            },
          },
        });
      }

      const existingAdmin = await tx.user.findFirst({
        where: { organizationId: org.id, role: 'COMPANY_ADMIN' },
      });
      if (existingAdmin) {
        throw new Error(
          `Duplicate admin prevented: organization '${orgSlug}' already has a COMPANY_ADMIN (${existingAdmin.email}).`
        );
      }

      const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });

      const admin = await tx.user.create({
        data: {
          organizationId: org.id,
          email: adminEmail,
          name: adminName,
          passwordHash,
          role: 'COMPANY_ADMIN',
          title: 'Company Administrator',
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: org.id,
          actorId: admin.id,
          action: 'CREATE',
          entityType: 'User',
          entityId: admin.id,
          updatedValues: { email: admin.email, role: admin.role, provisioned: true },
        },
      });

      console.log(`Provisioned COMPANY_ADMIN '${admin.email}' for organization '${org.slug}'.`);
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
