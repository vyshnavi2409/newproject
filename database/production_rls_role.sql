-- Create a dedicated non-superuser application role so PostgreSQL Row-Level Security (RLS)
-- policies on customer_orders, dataset_exports, and customer_download_logs are strictly enforced.
-- Replace 'CHANGE_STRONG_DB_PASSWORD' before executing in production.

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'dataintel_app') THEN
        CREATE ROLE dataintel_app LOGIN PASSWORD 'CHANGE_STRONG_DB_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END $$;

GRANT USAGE ON SCHEMA public TO dataintel_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO dataintel_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO dataintel_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dataintel_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO dataintel_app;
