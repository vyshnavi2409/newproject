-- Centralized Data Intelligence, Management & Distribution Platform
-- PostgreSQL 16/18 Schema (Normalized 3NF Core + Extensible Domains + RLS)

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- ==========================================
-- ENUMS
-- ==========================================
DO $$ BEGIN
    CREATE TYPE verification_level_enum AS ENUM (
        'unverified',
        'format_validated',
        'contact_verified',
        'source_verified',
        'fully_verified',
        'needs_review',
        'inactive',
        'rejected'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE record_status_enum AS ENUM (
        'active',
        'pending_review',
        'merged',
        'suppressed',
        'archived'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE sharing_eligibility_enum AS ENUM (
        'approved_all',
        'approved_restricted',
        'internal_only',
        'blocked'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE entity_type_enum AS ENUM (
        'student',
        'hr_contact',
        'company',
        'college',
        'job_opening',
        'candidate',
        'custom_domain'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE source_type_enum AS ENUM (
        'whatsapp',
        'apply_cloud',
        'college_database',
        'excel_import',
        'csv_import',
        'google_sheets',
        'manual_entry',
        'external_api'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ==========================================
-- 1. SHARED REFERENCE & TAXONOMY
-- ==========================================
CREATE TABLE IF NOT EXISTS locations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country         VARCHAR(100) NOT NULL DEFAULT 'India',
    state           VARCHAR(120),
    district        VARCHAR(120),
    city            VARCHAR(120),
    pincode         VARCHAR(20),
    normalized_key  VARCHAR(400) NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_locations_hierarchy ON locations (country, state, district, city);
CREATE INDEX IF NOT EXISTS idx_locations_city_trgm ON locations USING gin (city gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_locations_district_trgm ON locations USING gin (district gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_locations_state_trgm ON locations USING gin (state gin_trgm_ops);

CREATE TABLE IF NOT EXISTS taxonomy_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    taxonomy_type   VARCHAR(60) NOT NULL, -- 'company_category','industry','degree','branch','specialization','job_role'
    code            VARCHAR(80) NOT NULL,
    name            VARCHAR(150) NOT NULL,
    normalized_name VARCHAR(150) NOT NULL,
    parent_id       UUID REFERENCES taxonomy_categories(id) ON DELETE SET NULL,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (taxonomy_type, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_taxonomy_type_active ON taxonomy_categories (taxonomy_type, is_active, sort_order);

CREATE TABLE IF NOT EXISTS skills (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(120) NOT NULL,
    normalized_name VARCHAR(120) NOT NULL UNIQUE,
    skill_type      VARCHAR(40) NOT NULL DEFAULT 'technical_skill', -- 'programming_language','technical_skill','tool','certification','soft_skill'
    aliases         TEXT[] NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_skills_name_trgm ON skills USING gin (normalized_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_skills_aliases_gin ON skills USING gin (aliases);

-- ==========================================
-- 2. AUTH, RBAC & AUDIT
-- ==========================================
CREATE TABLE IF NOT EXISTS roles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(50) NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    description     TEXT
);

CREATE TABLE IF NOT EXISTS permissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id         UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id   UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- ==========================================
-- 3. DATA SOURCES
-- ==========================================
CREATE TABLE IF NOT EXISTS data_sources (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                VARCHAR(150) NOT NULL UNIQUE,
    source_type         source_type_enum NOT NULL,
    reliability_score   SMALLINT NOT NULL DEFAULT 70 CHECK (reliability_score BETWEEN 0 AND 100),
    authorization_notes TEXT,
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==========================================
-- 4. COLLEGE DATABASE
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_college_uid START 1001;
CREATE TABLE IF NOT EXISTS colleges (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    college_uid                 VARCHAR(24) NOT NULL UNIQUE DEFAULT ('COL-' || lpad(nextval('seq_college_uid')::text, 6, '0')),
    name                        VARCHAR(255) NOT NULL,
    normalized_name             VARCHAR(255) NOT NULL,
    location_id                 UUID REFERENCES locations(id) ON DELETE RESTRICT,
    address                     TEXT,
    university_affiliation      VARCHAR(200),
    college_type                VARCHAR(60) DEFAULT 'Engineering',
    website                     VARCHAR(255),
    placement_cell_email        VARCHAR(255),
    placement_cell_phone        VARCHAR(25),
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_colleges_name_trgm ON colleges USING gin (normalized_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_colleges_location ON colleges (location_id);

CREATE TABLE IF NOT EXISTS college_departments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    college_id  UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    degree_id   UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    branch_id   UUID NOT NULL REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    intake_size INT,
    UNIQUE (college_id, degree_id, branch_id)
);

-- ==========================================
-- 5. STUDENT DATABASE
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_student_uid START 100001;
CREATE TABLE IF NOT EXISTS students (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_uid                 VARCHAR(24) NOT NULL UNIQUE DEFAULT ('STU-' || lpad(nextval('seq_student_uid')::text, 6, '0')),
    full_name                   VARCHAR(200) NOT NULL,
    normalized_name             VARCHAR(200) NOT NULL,
    email                       VARCHAR(255),
    mobile_e164                 VARCHAR(25),
    alt_mobile_e164             VARCHAR(25),
    college_id                  UUID REFERENCES colleges(id) ON DELETE RESTRICT,
    degree_id                   UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    branch_id                   UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    specialization_id           UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    current_year_of_study       SMALLINT CHECK (current_year_of_study BETWEEN 1 AND 6),
    admission_year              SMALLINT CHECK (admission_year BETWEEN 1990 AND 2100),
    graduation_year             SMALLINT CHECK (graduation_year BETWEEN 1990 AND 2100),
    cgpa                        NUMERIC(4,2) CHECK (cgpa BETWEEN 0 AND 10),
    percentage                  NUMERIC(5,2) CHECK (percentage BETWEEN 0 AND 100),
    active_backlogs             SMALLINT CHECK (active_backlogs >= 0),
    resume_url                  TEXT,
    placement_status            VARCHAR(50) DEFAULT 'seeking',
    job_preferences             JSONB NOT NULL DEFAULT '{}'::jsonb,
    primary_source_id           UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    sharing_eligibility         sharing_eligibility_enum NOT NULL DEFAULT 'internal_only',
    permitted_purposes          TEXT[] NOT NULL DEFAULT '{}',
    last_verified_at            TIMESTAMPTZ,
    internal_remarks            TEXT,
    merged_into_id              UUID REFERENCES students(id) ON DELETE SET NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_students_active_email ON students (lower(email)) WHERE email IS NOT NULL AND record_status <> 'merged';
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_active_mobile ON students (mobile_e164) WHERE mobile_e164 IS NOT NULL AND record_status <> 'merged';
CREATE INDEX IF NOT EXISTS idx_students_filter_composite ON students (record_status, sharing_eligibility, overall_verification_status, graduation_year, current_year_of_study, branch_id, college_id);
CREATE INDEX IF NOT EXISTS idx_students_name_trgm ON students USING gin (normalized_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_students_job_prefs_gin ON students USING gin (job_preferences);

CREATE TABLE IF NOT EXISTS student_skills (
    student_id  UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    skill_id    UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    proficiency VARCHAR(30) DEFAULT 'intermediate',
    PRIMARY KEY (student_id, skill_id)
);
CREATE INDEX IF NOT EXISTS idx_student_skills_skill ON student_skills (skill_id, student_id);

CREATE TABLE IF NOT EXISTS student_certifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id      UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    title           VARCHAR(200) NOT NULL,
    issuing_org     VARCHAR(150),
    issued_year     SMALLINT,
    credential_url  TEXT
);

CREATE TABLE IF NOT EXISTS student_experiences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id      UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    exp_type        VARCHAR(30) NOT NULL,
    title           VARCHAR(200) NOT NULL,
    organization    VARCHAR(150),
    duration_months NUMERIC(4,1),
    description     TEXT,
    tech_stack      TEXT[] DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS student_preferred_locations (
    student_id  UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    PRIMARY KEY (student_id, location_id)
);

-- ==========================================
-- 6. COMPANY DATABASE
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_company_uid START 1001;
CREATE TABLE IF NOT EXISTS companies (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_uid                 VARCHAR(24) NOT NULL UNIQUE DEFAULT ('CMP-' || lpad(nextval('seq_company_uid')::text, 6, '0')),
    name                        VARCHAR(255) NOT NULL,
    normalized_name             VARCHAR(255) NOT NULL,
    domain                      VARCHAR(255),
    website                     VARCHAR(255),
    linkedin_url                TEXT,
    careers_page_url            TEXT,
    industry_id                 UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    company_type                VARCHAR(60),
    employee_size_range         VARCHAR(50),
    hq_location_id              UUID REFERENCES locations(id) ON DELETE RESTRICT,
    primary_source_id           UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    last_verified_at            TIMESTAMPTZ,
    internal_remarks            TEXT,
    merged_into_id              UUID REFERENCES companies(id) ON DELETE SET NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_companies_active_domain ON companies (lower(domain)) WHERE domain IS NOT NULL AND record_status <> 'merged';
CREATE INDEX IF NOT EXISTS idx_companies_name_trgm ON companies USING gin (normalized_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_companies_industry_type ON companies (industry_id, company_type, record_status);

CREATE TABLE IF NOT EXISTS company_categories (
    company_id  UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    PRIMARY KEY (company_id, category_id)
);
CREATE INDEX IF NOT EXISTS idx_company_categories_cat ON company_categories (category_id, company_id);

CREATE TABLE IF NOT EXISTS company_locations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    location_id     UUID NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    is_headquarters BOOLEAN NOT NULL DEFAULT false,
    office_label    VARCHAR(100),
    UNIQUE (company_id, location_id)
);
CREATE INDEX IF NOT EXISTS idx_company_locations_loc ON company_locations (location_id, company_id);

-- ==========================================
-- 7. HR DATABASE
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_hr_uid START 10001;
CREATE TABLE IF NOT EXISTS hr_contacts (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hr_uid                      VARCHAR(24) NOT NULL UNIQUE DEFAULT ('HR-' || lpad(nextval('seq_hr_uid')::text, 6, '0')),
    full_name                   VARCHAR(200) NOT NULL,
    normalized_name             VARCHAR(200) NOT NULL,
    designation                 VARCHAR(150),
    department                  VARCHAR(120),
    company_id                  UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    office_location_id          UUID REFERENCES locations(id) ON DELETE RESTRICT,
    official_email              VARCHAR(255),
    professional_phone_e164     VARCHAR(25),
    linkedin_url                TEXT,
    hiring_specialization       TEXT,
    hiring_experience_years     SMALLINT,
    primary_source_id           UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    sharing_eligibility         sharing_eligibility_enum NOT NULL DEFAULT 'internal_only',
    permitted_purposes          TEXT[] NOT NULL DEFAULT '{}',
    last_verified_at            TIMESTAMPTZ,
    internal_remarks            TEXT,
    merged_into_id              UUID REFERENCES hr_contacts(id) ON DELETE SET NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_hr_active_email ON hr_contacts (lower(official_email)) WHERE official_email IS NOT NULL AND record_status <> 'merged';
CREATE UNIQUE INDEX IF NOT EXISTS uq_hr_active_phone ON hr_contacts (professional_phone_e164) WHERE professional_phone_e164 IS NOT NULL AND record_status <> 'merged';
CREATE INDEX IF NOT EXISTS idx_hr_company_loc ON hr_contacts (company_id, office_location_id, record_status, sharing_eligibility, overall_verification_status);
CREATE INDEX IF NOT EXISTS idx_hr_name_trgm ON hr_contacts USING gin (normalized_name gin_trgm_ops);

CREATE TABLE IF NOT EXISTS hr_hiring_roles (
    hr_contact_id    UUID NOT NULL REFERENCES hr_contacts(id) ON DELETE CASCADE,
    role_category_id UUID NOT NULL REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    PRIMARY KEY (hr_contact_id, role_category_id)
);
CREATE INDEX IF NOT EXISTS idx_hr_hiring_roles_cat ON hr_hiring_roles (role_category_id, hr_contact_id);

-- ==========================================
-- 8. JOB & RECRUITMENT DATABASE
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_job_uid START 10001;
CREATE TABLE IF NOT EXISTS job_openings (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_uid                     VARCHAR(24) NOT NULL UNIQUE DEFAULT ('JOB-' || lpad(nextval('seq_job_uid')::text, 6, '0')),
    title                       VARCHAR(200) NOT NULL,
    company_id                  UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    hr_contact_id               UUID REFERENCES hr_contacts(id) ON DELETE SET NULL,
    location_id                 UUID REFERENCES locations(id) ON DELETE RESTRICT,
    role_category_id            UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    employment_type             VARCHAR(50) DEFAULT 'full_time',
    eligible_graduation_years   SMALLINT[] DEFAULT '{}',
    eligible_branch_ids         UUID[] DEFAULT '{}',
    min_cgpa                    NUMERIC(4,2),
    max_backlogs                SMALLINT,
    compensation_summary        VARCHAR(120),
    application_url             TEXT,
    application_deadline        DATE,
    job_status                  VARCHAR(40) NOT NULL DEFAULT 'open',
    primary_source_id           UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_skills (
    job_id      UUID NOT NULL REFERENCES job_openings(id) ON DELETE CASCADE,
    skill_id    UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    is_required BOOLEAN NOT NULL DEFAULT true,
    PRIMARY KEY (job_id, skill_id)
);

-- ==========================================
-- 9. CANDIDATE & TRAINING DATABASES
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_candidate_uid START 10001;
CREATE TABLE IF NOT EXISTS candidates (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_uid               VARCHAR(24) NOT NULL UNIQUE DEFAULT ('CND-' || lpad(nextval('seq_candidate_uid')::text, 6, '0')),
    student_id                  UUID UNIQUE REFERENCES students(id) ON DELETE SET NULL,
    full_name                   VARCHAR(200) NOT NULL,
    normalized_name             VARCHAR(200) NOT NULL,
    email                       VARCHAR(255),
    mobile_e164                 VARCHAR(25),
    current_location_id         UUID REFERENCES locations(id) ON DELETE RESTRICT,
    highest_qualification       VARCHAR(150),
    total_experience_months     SMALLINT NOT NULL DEFAULT 0,
    current_company             VARCHAR(200),
    notice_period_days          SMALLINT,
    resume_url                  TEXT,
    approval_status             VARCHAR(40) NOT NULL DEFAULT 'pending',
    primary_source_id           UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    sharing_eligibility         sharing_eligibility_enum NOT NULL DEFAULT 'internal_only',
    last_verified_at            TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS candidate_skills (
    candidate_id        UUID NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    skill_id            UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    years_experience    NUMERIC(4,1) DEFAULT 0,
    proficiency         VARCHAR(30),
    PRIMARY KEY (candidate_id, skill_id)
);

CREATE TABLE IF NOT EXISTS candidate_qualifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id    UUID NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    degree_name     VARCHAR(150) NOT NULL,
    specialization  VARCHAR(150),
    institution     VARCHAR(255),
    graduation_year SMALLINT,
    score_text      VARCHAR(40)
);

CREATE TABLE IF NOT EXISTS training_programs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           VARCHAR(200) NOT NULL,
    provider        VARCHAR(150),
    delivery_mode   VARCHAR(40),
    duration_hours  INT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS training_program_skills (
    program_id  UUID NOT NULL REFERENCES training_programs(id) ON DELETE CASCADE,
    skill_id    UUID NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    PRIMARY KEY (program_id, skill_id)
);

CREATE TABLE IF NOT EXISTS training_enrollments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type         entity_type_enum NOT NULL,
    entity_id           UUID NOT NULL,
    program_id          UUID NOT NULL REFERENCES training_programs(id) ON DELETE RESTRICT,
    assessment_score    NUMERIC(5,2),
    completion_status   VARCHAR(40) NOT NULL DEFAULT 'enrolled',
    completed_at        TIMESTAMPTZ
);

-- ==========================================
-- 10. EXTENSIBLE FUTURE DATASET DOMAINS
-- ==========================================
CREATE TABLE IF NOT EXISTS dataset_domains (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code                VARCHAR(60) NOT NULL UNIQUE,
    name                VARCHAR(150) NOT NULL,
    description         TEXT,
    field_schema_json   JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active           BOOLEAN NOT NULL DEFAULT true,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS custom_domain_records (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain_id                   UUID NOT NULL REFERENCES dataset_domains(id) ON DELETE RESTRICT,
    record_uid                  VARCHAR(32) NOT NULL UNIQUE,
    primary_name                VARCHAR(255) NOT NULL,
    email                       VARCHAR(255),
    mobile_e164                 VARCHAR(25),
    location_id                 UUID REFERENCES locations(id) ON DELETE RESTRICT,
    attributes                  JSONB NOT NULL DEFAULT '{}'::jsonb,
    primary_source_id           UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    overall_verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    record_status               record_status_enum NOT NULL DEFAULT 'active',
    sharing_eligibility         sharing_eligibility_enum NOT NULL DEFAULT 'internal_only',
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_custom_domain_attrs_gin ON custom_domain_records USING gin (attributes);

-- ==========================================
-- 11. CUSTOMERS, USERS & ORDERS
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_customer_uid START 1001;
CREATE TABLE IF NOT EXISTS customers (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_uid        VARCHAR(24) NOT NULL UNIQUE DEFAULT ('CUS-' || lpad(nextval('seq_customer_uid')::text, 6, '0')),
    organization_name   VARCHAR(255) NOT NULL,
    contact_person      VARCHAR(200) NOT NULL,
    email               VARCHAR(255) NOT NULL,
    mobile_e164         VARCHAR(25),
    industry_id         UUID REFERENCES taxonomy_categories(id) ON DELETE RESTRICT,
    location_id         UUID REFERENCES locations(id) ON DELETE RESTRICT,
    customer_type       VARCHAR(60) NOT NULL DEFAULT 'enterprise',
    account_status      VARCHAR(30) NOT NULL DEFAULT 'active',
    internal_remarks    TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    full_name       VARCHAR(200) NOT NULL,
    password_hash   TEXT NOT NULL,
    role_id         UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    customer_id     UUID REFERENCES customers(id) ON DELETE CASCADE,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    mfa_enabled     BOOLEAN NOT NULL DEFAULT false,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==========================================
-- 12. IMPORT STAGING, PROVENANCE & QUALITY
-- ==========================================
CREATE TABLE IF NOT EXISTS import_batches (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id           UUID NOT NULL REFERENCES data_sources(id) ON DELETE RESTRICT,
    entity_type         entity_type_enum NOT NULL,
    file_name           VARCHAR(255),
    file_format         VARCHAR(30) NOT NULL,
    file_object_key     TEXT,
    column_mapping      JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_rows          INT NOT NULL DEFAULT 0,
    valid_rows          INT NOT NULL DEFAULT 0,
    duplicate_rows      INT NOT NULL DEFAULT 0,
    error_rows          INT NOT NULL DEFAULT 0,
    imported_rows       INT NOT NULL DEFAULT 0,
    status              VARCHAR(40) NOT NULL DEFAULT 'uploaded',
    uploaded_by         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    approved_by         UUID REFERENCES users(id) ON DELETE RESTRICT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS import_staging_rows (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id            UUID NOT NULL REFERENCES import_batches(id) ON DELETE CASCADE,
    row_number          INT NOT NULL,
    raw_data            JSONB NOT NULL,
    normalized_data     JSONB NOT NULL DEFAULT '{}'::jsonb,
    validation_errors   JSONB NOT NULL DEFAULT '[]'::jsonb,
    missing_fields      TEXT[] NOT NULL DEFAULT '{}',
    duplicate_matches   JSONB NOT NULL DEFAULT '[]'::jsonb,
    row_action          VARCHAR(30) NOT NULL DEFAULT 'pending',
    resolved_entity_id  UUID,
    edited_by           UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (batch_id, row_number)
);
CREATE INDEX IF NOT EXISTS idx_staging_batch_action ON import_staging_rows (batch_id, row_action);

CREATE TABLE IF NOT EXISTS record_provenance (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type         entity_type_enum NOT NULL,
    entity_id           UUID NOT NULL,
    source_id           UUID NOT NULL REFERENCES data_sources(id) ON DELETE RESTRICT,
    import_batch_id     UUID REFERENCES import_batches(id) ON DELETE SET NULL,
    external_ref_id     VARCHAR(255),
    collected_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    imported_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    raw_snapshot        JSONB,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_provenance_entity ON record_provenance (entity_type, entity_id, collected_at DESC);

CREATE TABLE IF NOT EXISTS field_verifications (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type         entity_type_enum NOT NULL,
    entity_id           UUID NOT NULL,
    field_name          VARCHAR(80) NOT NULL,
    verification_status verification_level_enum NOT NULL DEFAULT 'unverified',
    verification_method VARCHAR(80),
    verified_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at         TIMESTAMPTZ,
    notes               TEXT,
    UNIQUE (entity_type, entity_id, field_name)
);
CREATE INDEX IF NOT EXISTS idx_field_verif_lookup ON field_verifications (entity_type, entity_id, verification_status);

CREATE TABLE IF NOT EXISTS dedup_candidates (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type         entity_type_enum NOT NULL,
    record_a_id         UUID NOT NULL,
    record_b_id         UUID NOT NULL,
    match_rule          VARCHAR(80) NOT NULL,
    similarity_score    NUMERIC(5,2) NOT NULL,
    status              VARCHAR(30) NOT NULL DEFAULT 'pending_review',
    reviewed_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (record_a_id <> record_b_id)
);
CREATE INDEX IF NOT EXISTS idx_dedup_queue ON dedup_candidates (status, entity_type, similarity_score DESC);

CREATE TABLE IF NOT EXISTS suppression_list (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type     entity_type_enum NOT NULL,
    identifier_type VARCHAR(40) NOT NULL,
    identifier_hash CHAR(64) NOT NULL,
    reason          TEXT NOT NULL,
    suppressed_by   UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (entity_type, identifier_type, identifier_hash)
);

-- ==========================================
-- 13. ORDERS, DATASET EXPORTS & LINEAGE
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS seq_order_uid START 1001;
CREATE TABLE IF NOT EXISTS customer_orders (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_uid               VARCHAR(24) NOT NULL UNIQUE DEFAULT ('ORD-' || lpad(nextval('seq_order_uid')::text, 6, '0')),
    customer_id             UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    requirement_title       VARCHAR(255) NOT NULL,
    requirement_description TEXT NOT NULL,
    target_entity_type      entity_type_enum NOT NULL,
    filter_criteria_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    approved_columns        TEXT[] NOT NULL DEFAULT '{}',
    requested_count         INT NOT NULL CHECK (requested_count > 0),
    available_count         INT NOT NULL DEFAULT 0,
    approved_count          INT NOT NULL DEFAULT 0,
    shared_count            INT NOT NULL DEFAULT 0,
    quoted_amount           NUMERIC(12,2),
    currency                CHAR(3) NOT NULL DEFAULT 'INR',
    payment_status          VARCHAR(30) NOT NULL DEFAULT 'unpaid',
    order_status            VARCHAR(40) NOT NULL DEFAULT 'submitted',
    delivery_status         VARCHAR(30) NOT NULL DEFAULT 'pending',
    allow_reuse_across_customers BOOLEAN NOT NULL DEFAULT true,
    assigned_sales_id       UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by             UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS seq_dataset_uid START 10001;
CREATE TABLE IF NOT EXISTS dataset_exports (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dataset_uid             VARCHAR(28) NOT NULL UNIQUE DEFAULT ('DS-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('seq_dataset_uid')::text, 6, '0')),
    order_id                UUID NOT NULL REFERENCES customer_orders(id) ON DELETE RESTRICT,
    version_number          INT NOT NULL DEFAULT 1,
    export_format           VARCHAR(10) NOT NULL CHECK (export_format IN ('xlsx', 'csv')),
    approved_fields         TEXT[] NOT NULL,
    record_count            INT NOT NULL,
    file_object_key         TEXT NOT NULL,
    file_checksum_sha256    CHAR(64) NOT NULL,
    generated_by            UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    shared_at               TIMESTAMPTZ,
    expires_at              TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (order_id, version_number)
);

CREATE TABLE IF NOT EXISTS dataset_export_items (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    export_id                UUID NOT NULL REFERENCES dataset_exports(id) ON DELETE CASCADE,
    entity_type              entity_type_enum NOT NULL,
    entity_id                UUID NOT NULL,
    exported_fields_snapshot JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_export_items_trace ON dataset_export_items (entity_type, entity_id, export_id);

CREATE TABLE IF NOT EXISTS customer_download_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    export_id           UUID NOT NULL REFERENCES dataset_exports(id) ON DELETE RESTRICT,
    customer_user_id    UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    downloaded_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_address          INET,
    user_agent          TEXT
);

CREATE TABLE IF NOT EXISTS saved_searches (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(150) NOT NULL,
    entity_type     entity_type_enum NOT NULL,
    filter_ast_json JSONB NOT NULL,
    created_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
    action          VARCHAR(100) NOT NULL,
    resource_type   VARCHAR(60) NOT NULL,
    resource_id     UUID,
    details_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address      INET,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON audit_logs (created_at DESC, resource_type);

-- ==========================================
-- 14. ROW-LEVEL SECURITY (CUSTOMER ISOLATION)
-- ==========================================
ALTER TABLE customer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE dataset_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_download_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_customer_orders_isolation ON customer_orders;
CREATE POLICY p_customer_orders_isolation ON customer_orders
    USING (
        coalesce(current_setting('app.current_role', true), '') <> 'customer'
        OR customer_id = NULLIF(current_setting('app.current_customer_id', true), '')::uuid
    );

DROP POLICY IF EXISTS p_dataset_exports_isolation ON dataset_exports;
CREATE POLICY p_dataset_exports_isolation ON dataset_exports
    USING (
        coalesce(current_setting('app.current_role', true), '') <> 'customer'
        OR EXISTS (
            SELECT 1 FROM customer_orders co
            WHERE co.id = dataset_exports.order_id
              AND co.customer_id = NULLIF(current_setting('app.current_customer_id', true), '')::uuid
        )
    );

DROP POLICY IF EXISTS p_download_logs_isolation ON customer_download_logs;
CREATE POLICY p_download_logs_isolation ON customer_download_logs
    USING (
        coalesce(current_setting('app.current_role', true), '') <> 'customer'
        OR customer_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    );
