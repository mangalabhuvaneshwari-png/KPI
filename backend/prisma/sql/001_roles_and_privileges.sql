-- =============================================================================
-- Phase 2B: Three-Role PostgreSQL Least-Privilege Setup
-- Execute as `postgres` superuser ONCE after installing PostgreSQL 16.
-- Replace <MIGRATOR_PASSWORD> and <APP_RUNTIME_PASSWORD> before running.
-- =============================================================================

-- 1. Create dedicated migration role (owns schema & objects, no superuser)
CREATE ROLE projectkpi_migrator WITH
  LOGIN
  PASSWORD '<MIGRATOR_PASSWORD>'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION;

-- 2. Create restricted runtime role (DML only, no DDL, no superuser)
CREATE ROLE projectkpi_app WITH
  LOGIN
  PASSWORD '<APP_RUNTIME_PASSWORD>'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION;

-- 3. Create application database owned by projectkpi_migrator
CREATE DATABASE projectkpi_db OWNER projectkpi_migrator;

-- 4. Connect to projectkpi_db and configure schema & default privileges
\c projectkpi_db

REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO projectkpi_migrator;

GRANT ALL ON SCHEMA public TO projectkpi_migrator;
GRANT USAGE ON SCHEMA public TO projectkpi_app;

-- 5. Ensure future tables & sequences created by projectkpi_migrator
--    automatically grant required runtime DML privileges to projectkpi_app
ALTER DEFAULT PRIVILEGES FOR ROLE projectkpi_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO projectkpi_app;

ALTER DEFAULT PRIVILEGES FOR ROLE projectkpi_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO projectkpi_app;
