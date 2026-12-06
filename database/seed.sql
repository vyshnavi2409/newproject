-- Initial Reference Seed Data (Roles, Permissions, Taxonomy Categories, Skills, Data Sources)

INSERT INTO roles (code, name, description) VALUES
    ('super_admin', 'Super Administrator', 'Complete database access, user management, order approval, audit logs, and system settings.'),
    ('data_manager', 'Data Manager', 'Import records, clean/validate staging rows, manage categories, update verification statuses, resolve duplicates.'),
    ('sales_crm', 'Sales / CRM Team', 'Manage customers, submit requirements, search approved datasets, prepare quotations, track orders.'),
    ('customer', 'Customer', 'Submit own requirements, track own order status, and download purchased datasets only.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO permissions (code, description) VALUES
    ('master_db:read', 'Read core master database entities'),
    ('master_db:write', 'Create or update core database entities'),
    ('pii:read_unmasked', 'View unmasked mobile numbers and personal emails'),
    ('pii:export', 'Include sensitive contact fields in dataset exports'),
    ('imports:manage', 'Upload, map, clean, and commit bulk imports'),
    ('quality:verify', 'Update field/record verification levels and resolve duplicates'),
    ('taxonomy:manage', 'Create and edit configurable categories, skills, and domains'),
    ('customers:manage', 'Manage customer accounts and requirements'),
    ('orders:scope', 'Scope datasets and prepare quotations'),
    ('orders:approve', 'Approve customer orders and release exports'),
    ('exports:generate', 'Generate downloadable dataset files'),
    ('exports:download_own', 'Download datasets from own purchased orders'),
    ('audit:read', 'View audit logs and full export traceability'),
    ('users:manage', 'Create and manage platform users and roles')
ON CONFLICT (code) DO NOTHING;

-- Assign role permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = 'super_admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'data_manager'
  AND p.code IN ('master_db:read', 'master_db:write', 'pii:read_unmasked', 'imports:manage', 'quality:verify', 'taxonomy:manage')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'sales_crm'
  AND p.code IN ('master_db:read', 'customers:manage', 'orders:scope')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'customer'
  AND p.code IN ('exports:download_own')
ON CONFLICT DO NOTHING;

-- Default Data Sources
INSERT INTO data_sources (name, source_type, reliability_score, authorization_notes) VALUES
    ('College TPO Roster', 'college_database', 90, 'Official placement office shared rosters'),
    ('Apply.cloud API', 'apply_cloud', 88, 'Authorized recruitment platform sync'),
    ('WhatsApp Recruitment Channels', 'whatsapp', 65, 'Curated WhatsApp group/channel announcements'),
    ('Bulk Excel Import', 'excel_import', 75, 'Structured .xlsx spreadsheets'),
    ('Bulk CSV Import', 'csv_import', 75, 'Structured .csv files'),
    ('Google Sheets Export', 'google_sheets', 78, 'Internal curated sheets'),
    ('Manual Entry', 'manual_entry', 85, 'Direct entry by internal team')
ON CONFLICT (name) DO NOTHING;

-- Taxonomy Categories: Company Categories
INSERT INTO taxonomy_categories (taxonomy_type, code, name, normalized_name, sort_order) VALUES
    ('company_category', 'MNC', 'MNC Companies', 'mnc companies', 1),
    ('company_category', 'INDIAN_IT', 'Indian IT Companies', 'indian it companies', 2),
    ('company_category', 'IT_SERVICES', 'IT Services Companies', 'it services companies', 3),
    ('company_category', 'PRODUCT_BASED', 'Product-Based Companies', 'product-based companies', 4),
    ('company_category', 'SAAS', 'SaaS Companies', 'saas companies', 5),
    ('company_category', 'STARTUP', 'Startups', 'startups', 6),
    ('company_category', 'FINTECH', 'FinTech', 'fintech', 7),
    ('company_category', 'CONSULTING', 'Consulting Companies', 'consulting companies', 8),
    ('company_category', 'MANUFACTURING', 'Manufacturing Companies', 'manufacturing companies', 9),
    ('company_category', 'ENGINEERING', 'Engineering Companies', 'engineering companies', 10),
    ('company_category', 'NON_IT', 'Non-IT Companies', 'non-it companies', 11),
    -- Industries
    ('industry', 'IT_SOFTWARE', 'IT / Software Development', 'it / software development', 1),
    ('industry', 'FINTECH', 'Financial Technology', 'financial technology', 2),
    ('industry', 'ECOMMERCE', 'E-Commerce', 'e-commerce', 3),
    ('industry', 'MANUFACTURING', 'Manufacturing & Core Engineering', 'manufacturing & core engineering', 4),
    ('industry', 'CONSULTING', 'Consulting & Advisory', 'consulting & advisory', 5),
    ('industry', 'HEALTHCARE', 'Healthcare & Life Sciences', 'healthcare & life sciences', 6),
    ('industry', 'EDTECH', 'EdTech', 'edtech', 7),
    -- Degrees
    ('degree', 'BTECH', 'B.Tech', 'b.tech', 1),
    ('degree', 'BE', 'B.E.', 'b.e.', 2),
    ('degree', 'MTECH', 'M.Tech', 'm.tech', 3),
    ('degree', 'MCA', 'MCA', 'mca', 4),
    ('degree', 'BSC', 'B.Sc', 'b.sc', 5),
    -- Branches
    ('branch', 'CSE', 'CSE', 'cse', 1),
    ('branch', 'AIML', 'AI/ML', 'ai/ml', 2),
    ('branch', 'ECE', 'ECE', 'ece', 3),
    ('branch', 'EEE', 'EEE', 'eee', 4),
    ('branch', 'IT', 'IT', 'it', 5),
    ('branch', 'MECH', 'Mechanical', 'mechanical', 6),
    ('branch', 'CIVIL', 'Civil', 'civil', 7),
    ('branch', 'DS', 'Data Science', 'data science', 8),
    -- Specializations
    ('specialization', 'AI_ML', 'Artificial Intelligence & Machine Learning', 'artificial intelligence & machine learning', 1),
    ('specialization', 'CYBER', 'Cyber Security', 'cyber security', 2),
    ('specialization', 'CLOUD', 'Cloud Computing', 'cloud computing', 3),
    ('specialization', 'FULLSTACK', 'Full Stack Development', 'full stack development', 4),
    -- Job Roles
    ('job_role', 'SWE', 'Software Developer', 'software developer', 1),
    ('job_role', 'DATA_ANALYST', 'Data Analyst', 'data analyst', 2),
    ('job_role', 'ML_ENGINEER', 'ML Engineer', 'ml engineer', 3),
    ('job_role', 'QA_ENGINEER', 'QA / Test Engineer', 'qa / test engineer', 4),
    ('job_role', 'DEVOPS', 'DevOps / Cloud Engineer', 'devops / cloud engineer', 5),
    ('job_role', 'CAMPUS_INTERN', 'Software Engineering Intern', 'software engineering intern', 6)
ON CONFLICT (taxonomy_type, normalized_name) DO NOTHING;

-- Canonical Skills
INSERT INTO skills (name, normalized_name, skill_type, aliases) VALUES
    ('Python', 'python', 'programming_language', ARRAY['py', 'python3']),
    ('Java', 'java', 'programming_language', ARRAY['core java', 'j2ee']),
    ('JavaScript', 'javascript', 'programming_language', ARRAY['js', 'ecmascript']),
    ('TypeScript', 'typescript', 'programming_language', ARRAY['ts']),
    ('C++', 'c++', 'programming_language', ARRAY['cpp']),
    ('SQL', 'sql', 'programming_language', ARRAY['postgresql', 'mysql']),
    ('React', 'react', 'technical_skill', ARRAY['reactjs', 'react.js']),
    ('Node.js', 'node.js', 'technical_skill', ARRAY['nodejs']),
    ('FastAPI', 'fastapi', 'technical_skill', ARRAY['python fastapi']),
    ('Machine Learning', 'machine learning', 'technical_skill', ARRAY['ml']),
    ('Data Science', 'data science', 'technical_skill', ARRAY['ds']),
    ('AWS', 'aws', 'tool', ARRAY['amazon web services']),
    ('Docker', 'docker', 'tool', ARRAY['containers'])
ON CONFLICT (normalized_name) DO NOTHING;
