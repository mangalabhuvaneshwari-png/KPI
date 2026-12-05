-- =============================================================================
-- Phase 2B: Post-Migration AuditLog Immutability Hardening
-- Execute as `projectkpi_migrator` (or `postgres`) AFTER `npx prisma migrate deploy`.
-- Ensures `projectkpi_app` can INSERT and SELECT audit logs, but NEVER UPDATE or DELETE.
-- =============================================================================

\c projectkpi_db

REVOKE UPDATE, DELETE ON TABLE "AuditLog" FROM projectkpi_app;
