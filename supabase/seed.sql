-- ============================================================
-- BP & AF Insurance Broker — Supabase Seed Data
-- Run AFTER all migrations (001-017) in Supabase SQL Editor
-- Creates: 3 auth users + branch + commission rules + sample data + sales leads
--
-- Default credentials:
--   Admin:    admin@bpaf.com      / Admin@123456
--   Manager:  manager@bpaf.com    / Manager@123456
--   Employee: employee@bpaf.com   / Employee@123456
-- ============================================================

-- ──────────────────────────────────────────────────────────────
-- STEP 1 — Auth Users (Supabase auth.users)
-- Passwords are bcrypt-hashed. Uses pgcrypto (pre-enabled in Supabase).
-- The 3 UUIDs are fixed so we can reference them below.
-- ──────────────────────────────────────────────────────────────

DO $$
DECLARE
  admin_id    UUID := '00000000-0000-0000-0000-000000000001';
  manager_id  UUID := '00000000-0000-0000-0000-000000000002';
  employee_id UUID := '00000000-0000-0000-0000-000000000003';
BEGIN

  -- Admin user
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    aud, role,
    raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) VALUES (
    admin_id, '00000000-0000-0000-0000-000000000000',
    'admin@bpaf.com',
    crypt('Admin@123456', gen_salt('bf')),
    NOW(), NOW(), NOW(),
    'authenticated', 'authenticated',
    '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
    '{"name":"Admin User","role":"admin"}'::jsonb,
    '', '', '', ''
  ) ON CONFLICT (id) DO NOTHING;

  -- Manager user
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    aud, role,
    raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) VALUES (
    manager_id, '00000000-0000-0000-0000-000000000000',
    'manager@bpaf.com',
    crypt('Manager@123456', gen_salt('bf')),
    NOW(), NOW(), NOW(),
    'authenticated', 'authenticated',
    '{"provider":"email","providers":["email"],"role":"manager"}'::jsonb,
    '{"name":"Priya Sharma","role":"manager"}'::jsonb,
    '', '', '', ''
  ) ON CONFLICT (id) DO NOTHING;

  -- Employee user
  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    aud, role,
    raw_app_meta_data, raw_user_meta_data,
    confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) VALUES (
    employee_id, '00000000-0000-0000-0000-000000000000',
    'employee@bpaf.com',
    crypt('Employee@123456', gen_salt('bf')),
    NOW(), NOW(), NOW(),
    'authenticated', 'authenticated',
    '{"provider":"email","providers":["email"],"role":"employee"}'::jsonb,
    '{"name":"Rahul Verma","role":"employee"}'::jsonb,
    '', '', '', ''
  ) ON CONFLICT (id) DO NOTHING;

END $$;

-- ──────────────────────────────────────────────────────────────
-- STEP 2 — Branch
-- ──────────────────────────────────────────────────────────────

INSERT INTO branches (id, name, address, city, state, pincode, phone, is_active)
VALUES (
  '10000000-0000-0000-0000-000000000001',
  'BP & AF Main Branch',
  '42 Insurance Tower, MG Road',
  'Mumbai',
  'Maharashtra',
  '400001',
  '+91 22 1234 5678',
  true
) ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 3 — Public User Profiles (public.users)
-- Must match the auth.users IDs created above
-- ──────────────────────────────────────────────────────────────

INSERT INTO users (id, name, email, role, status, phone, branch_id, bio)
VALUES
  (
    '00000000-0000-0000-0000-000000000001',
    'Admin User',
    'admin@bpaf.com',
    'admin',
    'active',
    '+91 98765 00001',
    '10000000-0000-0000-0000-000000000001',
    'System Administrator'
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'Priya Sharma',
    'manager@bpaf.com',
    'manager',
    'active',
    '+91 98765 00002',
    '10000000-0000-0000-0000-000000000001',
    'Branch Manager — Mumbai'
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'Rahul Verma',
    'employee@bpaf.com',
    'employee',
    'active',
    '+91 98765 00003',
    '10000000-0000-0000-0000-000000000001',
    'Insurance Advisor'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 4 — Commission Rules (all policy types)
-- ──────────────────────────────────────────────────────────────

DELETE FROM commission_rules WHERE is_active = true AND policy_type IN (
  'motor', 'health', 'life', 'fire', 'marine', 'burglary',
  'liability', 'workmen_compensation', 'car_ear', 'surety_bond', 'travel', 'other'
);

INSERT INTO commission_rules (policy_type, commission_type, value, min_premium, max_premium, insurer_name, is_active)
VALUES
  -- Motor
  ('motor',                  'percentage', 10.00,  NULL,     NULL,     NULL,              true),
  ('motor',                  'percentage', 12.50,  50000.00, NULL,     'Bajaj Allianz',   true),
  -- Health
  ('health',                 'percentage', 15.00,  NULL,     NULL,     NULL,              true),
  ('health',                 'percentage', 17.50,  25000.00, NULL,     'Star Health',     true),
  -- Life
  ('life',                   'percentage', 20.00,  NULL,     NULL,     NULL,              true),
  -- Fire
  ('fire',                   'percentage',  8.00,  NULL,     NULL,     NULL,              true),
  -- Marine
  ('marine',                 'percentage',  7.50,  NULL,     NULL,     NULL,              true),
  -- Burglary
  ('burglary',               'percentage',  8.00,  NULL,     NULL,     NULL,              true),
  -- Liability
  ('liability',              'percentage', 10.00,  NULL,     NULL,     NULL,              true),
  -- Workmen Compensation
  ('workmen_compensation',   'percentage',  9.00,  NULL,     NULL,     NULL,              true),
  -- CAR / EAR
  ('car_ear',                'percentage', 11.00,  NULL,     NULL,     NULL,              true),
  -- Surety Bond
  ('surety_bond',            'flat',       5000.00,NULL,     NULL,     NULL,              true),
  -- Travel
  ('travel',                 'percentage', 12.00,  NULL,     NULL,     NULL,              true),
  -- Other (catch-all)
  ('other',                  'percentage',  8.00,  NULL,     NULL,     NULL,              true)
ON CONFLICT DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 5 — Sample Customers
-- ──────────────────────────────────────────────────────────────

-- Reset customer counter to 0 before seeding so UIDs start at C-0001
UPDATE counters SET count = 0 WHERE id = 'customers';

INSERT INTO customers (id, uid, name, email, phone, address, city, state, pincode, status, created_by)
VALUES
  (
    '20000000-0000-0000-0000-000000000001',
    'C-0001',
    'Arjun Mehta',
    'arjun.mehta@email.com',
    '+91 98001 11111',
    '12 Park Lane',
    'Mumbai',
    'Maharashtra',
    '400002',
    'active',
    '00000000-0000-0000-0000-000000000002'
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    'C-0002',
    'Sunita Rajan',
    'sunita.rajan@email.com',
    '+91 98001 22222',
    '7 Gandhi Nagar',
    'Pune',
    'Maharashtra',
    '411001',
    'active',
    '00000000-0000-0000-0000-000000000003'
  ),
  (
    '20000000-0000-0000-0000-000000000003',
    'C-0003',
    'Vikram Singh',
    'vikram.singh@email.com',
    '+91 98001 33333',
    '55 Industrial Estate',
    'Nagpur',
    'Maharashtra',
    '440001',
    'active',
    '00000000-0000-0000-0000-000000000003'
  ),
  (
    '20000000-0000-0000-0000-000000000004',
    'C-0004',
    'Deepa Iyer',
    'deepa.iyer@email.com',
    '+91 98001 44444',
    '3 Rose Garden',
    'Thane',
    'Maharashtra',
    '400601',
    'active',
    '00000000-0000-0000-0000-000000000002'
  ),
  (
    '20000000-0000-0000-0000-000000000005',
    'C-0005',
    'Ravi Joshi',
    'ravi.joshi@email.com',
    '+91 98001 55555',
    '88 MHB Colony',
    'Nashik',
    'Maharashtra',
    '422001',
    'active',
    '00000000-0000-0000-0000-000000000003'
  )
ON CONFLICT (id) DO NOTHING;

-- Sync customer counter
UPDATE counters SET count = (SELECT COUNT(*) FROM customers) WHERE id = 'customers';

-- ──────────────────────────────────────────────────────────────
-- STEP 6 — Sample Policies
-- ──────────────────────────────────────────────────────────────

INSERT INTO policies (
  id, policy_number, policy_type, customer_id, customer_name,
  start_date, end_date, premium_amount, sum_insured,
  insurer_name, payment_frequency, status,
  assigned_to, assigned_to_name,
  locked_for_employee, verification_confirmed,
  branch_id, created_by
)
VALUES
  -- Motor policy — active
  (
    '30000000-0000-0000-0000-000000000001',
    'MOTOR-2026-0001', 'motor',
    '20000000-0000-0000-0000-000000000001', 'Arjun Mehta',
    '2026-01-01', '2027-01-01',
    18500.00, 500000.00,
    'Bajaj Allianz', 'annual', 'active',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    false, true,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002'
  ),
  -- Health policy — active
  (
    '30000000-0000-0000-0000-000000000002',
    'HEALTH-2026-0001', 'health',
    '20000000-0000-0000-0000-000000000002', 'Sunita Rajan',
    '2026-02-01', '2027-02-01',
    24000.00, 1000000.00,
    'Star Health', 'annual', 'active',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    false, true,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002'
  ),
  -- Life policy — active
  (
    '30000000-0000-0000-0000-000000000003',
    'LIFE-2026-0001', 'life',
    '20000000-0000-0000-0000-000000000003', 'Vikram Singh',
    '2026-01-15', '2036-01-15',
    36000.00, 5000000.00,
    'LIC of India', 'annual', 'active',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    false, false,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001'
  ),
  -- Fire policy — expiring soon (30 days)
  (
    '30000000-0000-0000-0000-000000000004',
    'FIRE-2025-0001', 'fire',
    '20000000-0000-0000-0000-000000000004', 'Deepa Iyer',
    '2025-03-15', '2026-04-12',  -- expires ~30 days from 2026-03-13
    12000.00, 2000000.00,
    'United India', 'annual', 'active',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    false, true,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002'
  ),
  -- Motor policy — expired (for overdue testing)
  (
    '30000000-0000-0000-0000-000000000005',
    'MOTOR-2025-0001', 'motor',
    '20000000-0000-0000-0000-000000000005', 'Ravi Joshi',
    '2025-01-01', '2026-01-01',
    15000.00, 300000.00,
    'TATA AIG', 'annual', 'expired',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    false, true,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 7 — Sample Premiums
-- ──────────────────────────────────────────────────────────────

INSERT INTO premiums (
  id, policy_id, policy_number, customer_id, customer_name,
  amount, period, due_date, status,
  collected_date, collected_at, collected_by, created_by
)
VALUES
  -- MOTOR-2026-0001 collected
  (
    '40000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001', 'MOTOR-2026-0001',
    '20000000-0000-0000-0000-000000000001', 'Arjun Mehta',
    18500.00, '2026-01', '2026-01-05', 'collected',
    '2026-01-03', '2026-01-03 10:30:00+05:30',
    '00000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000003'
  ),
  -- HEALTH-2026-0001 collected
  (
    '40000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000002', 'HEALTH-2026-0001',
    '20000000-0000-0000-0000-000000000002', 'Sunita Rajan',
    24000.00, '2026-02', '2026-02-05', 'collected',
    '2026-02-04', '2026-02-04 11:00:00+05:30',
    '00000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000003'
  ),
  -- LIFE-2026-0001 pending
  (
    '40000000-0000-0000-0000-000000000003',
    '30000000-0000-0000-0000-000000000003', 'LIFE-2026-0001',
    '20000000-0000-0000-0000-000000000003', 'Vikram Singh',
    36000.00, '2026-01', '2026-01-20', 'pending',
    NULL, NULL, NULL,
    '00000000-0000-0000-0000-000000000001'
  ),
  -- FIRE-2025-0001 overdue
  (
    '40000000-0000-0000-0000-000000000004',
    '30000000-0000-0000-0000-000000000004', 'FIRE-2025-0001',
    '20000000-0000-0000-0000-000000000004', 'Deepa Iyer',
    12000.00, '2026-02', '2026-02-15', 'overdue',
    NULL, NULL, NULL,
    '00000000-0000-0000-0000-000000000002'
  ),
  -- MOTOR-2025-0001 overdue (expired policy)
  (
    '40000000-0000-0000-0000-000000000005',
    '30000000-0000-0000-0000-000000000005', 'MOTOR-2025-0001',
    '20000000-0000-0000-0000-000000000005', 'Ravi Joshi',
    15000.00, '2025-12', '2026-01-05', 'overdue',
    NULL, NULL, NULL,
    '00000000-0000-0000-0000-000000000001'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 8 — Sample Renewals (for policies expiring soon)
-- ──────────────────────────────────────────────────────────────

INSERT INTO renewals (
  id, policy_id, policy_number, customer_id, customer_name,
  status, due_date, updated_by, created_by
)
VALUES
  -- FIRE-2025-0001 expiring ~30 days — due
  (
    '50000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000004', 'FIRE-2025-0001',
    '20000000-0000-0000-0000-000000000004', 'Deepa Iyer',
    'due', '2026-04-12',
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000002'
  ),
  -- MOTOR-2025-0001 expired — lost
  (
    '50000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000005', 'MOTOR-2025-0001',
    '20000000-0000-0000-0000-000000000005', 'Ravi Joshi',
    'lost', '2026-01-01',
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000002'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 9 — Holidays (2026)
-- ──────────────────────────────────────────────────────────────

ALTER TABLE holidays DROP CONSTRAINT IF EXISTS uq_holidays_date;
ALTER TABLE holidays ADD CONSTRAINT uq_holidays_date UNIQUE (date);

INSERT INTO holidays (name, date, is_recurring)
VALUES
  ('Republic Day',            '2026-01-26', true),
  ('Holi',                    '2026-03-18', false),
  ('Good Friday',             '2026-04-03', false),
  ('Ambedkar Jayanti',        '2026-04-14', true),
  ('Maharashtra Day',         '2026-05-01', true),
  ('Independence Day',        '2026-08-15', true),
  ('Gandhi Jayanti',          '2026-10-02', true),
  ('Diwali',                  '2026-10-20', false),
  ('Diwali (2nd day)',        '2026-10-21', false),
  ('Christmas',               '2026-12-25', true)
ON CONFLICT (date) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 10 — Attendance (today + last 5 working days)
-- ──────────────────────────────────────────────────────────────

-- Today's check-in for all 3 users
INSERT INTO attendance (user_id, user_name, date, check_in, status, source)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Admin User',    CURRENT_DATE, NOW() - INTERVAL '3 hours', 'present', 'self'),
  ('00000000-0000-0000-0000-000000000002', 'Priya Sharma',  CURRENT_DATE, NOW() - INTERVAL '3 hours 15 minutes', 'present', 'self'),
  ('00000000-0000-0000-0000-000000000003', 'Rahul Verma',   CURRENT_DATE, NOW() - INTERVAL '2 hours 45 minutes', 'late', 'self')
ON CONFLICT (user_id, date) DO NOTHING;

-- Yesterday
INSERT INTO attendance (user_id, user_name, date, check_in, check_out, status, worked_hours, source)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Admin User',    CURRENT_DATE - 1, NOW() - INTERVAL '27 hours', NOW() - INTERVAL '19 hours', 'present', 8.0, 'self'),
  ('00000000-0000-0000-0000-000000000002', 'Priya Sharma',  CURRENT_DATE - 1, NOW() - INTERVAL '27 hours 10 minutes', NOW() - INTERVAL '19 hours 5 minutes', 'present', 8.0, 'self'),
  ('00000000-0000-0000-0000-000000000003', 'Rahul Verma',   CURRENT_DATE - 1, NOW() - INTERVAL '26 hours 45 minutes', NOW() - INTERVAL '21 hours 30 minutes', 'present', 5.25, 'self')
ON CONFLICT (user_id, date) DO NOTHING;

-- Two days ago — employee absent
INSERT INTO attendance (user_id, user_name, date, status, source)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Admin User',    CURRENT_DATE - 2, 'present', 'self'),
  ('00000000-0000-0000-0000-000000000002', 'Priya Sharma',  CURRENT_DATE - 2, 'present', 'self'),
  ('00000000-0000-0000-0000-000000000003', 'Rahul Verma',   CURRENT_DATE - 2, 'absent',  'system')
ON CONFLICT (user_id, date) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 11 — Sample Notifications
-- ──────────────────────────────────────────────────────────────

DELETE FROM notifications WHERE title IN (
  'Policy Verified', 'New Commission', 'Renewal Due', 'Overdue Premium'
);

INSERT INTO notifications (user_id, title, message, type, read, link)
VALUES
  (
    '00000000-0000-0000-0000-000000000001',
    'Policy Verified',
    'Policy MOTOR-2026-0001 for Arjun Mehta has been verified.',
    'system', false, '/dashboard/policies'
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'New Commission',
    'Commission of ₹1850 created for policy MOTOR-2026-0001',
    'commission', false, '/dashboard/commissions'
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'New Commission',
    'Commission of ₹4200 created for policy HEALTH-2026-0001',
    'commission', true, '/dashboard/commissions'
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'Renewal Due',
    'Policy FIRE-2025-0001 for Deepa Iyer is due for renewal on 12 Apr 2026',
    'renewal', false, '/dashboard/renewals'
  ),
  (
    '00000000-0000-0000-0000-000000000001',
    'Overdue Premium',
    'Premium for FIRE-2025-0001 (Deepa Iyer) is overdue since 15 Feb 2026.',
    'system', false, '/dashboard/premiums'
  )
ON CONFLICT DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 11B — Sample Sales Leads
-- ──────────────────────────────────────────────────────────────

-- Reset lead counter to 0 before seeding
UPDATE counters SET count = 0 WHERE id = 'leads';

INSERT INTO sales_leads (
  id, lead_number, lead_date, customer_name, mobile, alt_mobile, email,
  source, assigned_to, assigned_to_name, priority, status,
  notes, follow_up_date, meeting_date,
  poc_name, location, client_type, estimated_value,
  branch_id, created_by, created_by_name,
  created_at, updated_at
)
VALUES
  -- Lead 1: New corporate lead assigned to employee
  (
    '60000000-0000-0000-0000-000000000001',
    'L-0001', '2026-03-10',
    'Tata Motors Ltd', '9876543210', NULL, 'fleet@tatamotors.com',
    'referral', '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    'high', 'interested',
    'Fleet insurance for 50 vehicles. Decision expected by April.',
    '2026-03-20', '2026-03-18',
    'Amit Deshmukh', 'Pune', 'corporate', 2500000.00,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '7 days', NOW() - INTERVAL '1 day'
  ),
  -- Lead 2: SME walk-in, follow-up needed
  (
    '60000000-0000-0000-0000-000000000002',
    'L-0002', '2026-03-12',
    'Raj Enterprises', '9876501234', '9876505678', 'raj@rajenterprises.in',
    'walk_in', '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    'medium', 'follow_up',
    'Needs fire + burglary insurance for warehouse.',
    '2026-03-19', NULL,
    'Rajesh Gupta', 'Mumbai', 'sme', 450000.00,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '2 days'
  ),
  -- Lead 3: Individual, new lead from online
  (
    '60000000-0000-0000-0000-000000000003',
    'L-0003', '2026-03-15',
    'Neha Kapoor', '8899776655', NULL, 'neha.kapoor@gmail.com',
    'online', '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    'low', 'new',
    'Enquired about health insurance for family of 4.',
    NULL, NULL,
    NULL, 'Thane', 'individual', 35000.00,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'
  ),
  -- Lead 4: Converted lead
  (
    '60000000-0000-0000-0000-000000000004',
    'L-0004', '2026-02-20',
    'Manoj Patil', '9988776655', NULL, 'manoj.patil@email.com',
    'telecall', '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    'medium', 'converted',
    'Motor insurance converted. Policy MOTOR-2026-0001.',
    NULL, '2026-03-01',
    NULL, 'Nashik', 'individual', 18500.00,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '25 days', NOW() - INTERVAL '10 days'
  ),
  -- Lead 5: Contractor lead, proposal sent
  (
    '60000000-0000-0000-0000-000000000005',
    'L-0005', '2026-03-14',
    'Sharma Construction Pvt Ltd', '9123456789', NULL, 'info@sharmaconstruction.co.in',
    'agent', '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    'urgent', 'proposal_sent',
    'CAR/EAR policy for highway project worth ₹50Cr. Agent: Krishnan.',
    '2026-03-22', '2026-03-16',
    'Vikram Sharma', 'Nagpur', 'contractor', 1200000.00,
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001', 'Admin User',
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- Sync lead counter
UPDATE counters SET count = GREATEST(
  (SELECT COUNT(*) FROM sales_leads WHERE deleted_at IS NULL),
  COALESCE((SELECT count FROM counters WHERE id = 'leads'), 0)
) WHERE id = 'leads';

-- Lead Timeline entries
INSERT INTO lead_timeline (
  id, lead_id, action, description, next_action,
  performed_by, performed_by_name,
  created_at, updated_at
)
VALUES
  -- L-0001 timeline
  (
    '61000000-0000-0000-0000-000000000001',
    '60000000-0000-0000-0000-000000000001',
    'created', 'Lead L-0001 created for Tata Motors Ltd', NULL,
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '7 days', NOW() - INTERVAL '7 days'
  ),
  (
    '61000000-0000-0000-0000-000000000002',
    '60000000-0000-0000-0000-000000000001',
    'status_change', 'Status changed from new to contacted', 'Schedule meeting with fleet manager',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days'
  ),
  (
    '61000000-0000-0000-0000-000000000003',
    '60000000-0000-0000-0000-000000000001',
    'note_added', 'Spoke with Amit Deshmukh. They need comprehensive fleet insurance for 50 commercial vehicles.', 'Prepare proposal by Friday',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'
  ),
  (
    '61000000-0000-0000-0000-000000000004',
    '60000000-0000-0000-0000-000000000001',
    'status_change', 'Status changed from contacted to interested', NULL,
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'
  ),
  -- L-0002 timeline
  (
    '61000000-0000-0000-0000-000000000005',
    '60000000-0000-0000-0000-000000000002',
    'created', 'Lead L-0002 created for Raj Enterprises', NULL,
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days'
  ),
  (
    '61000000-0000-0000-0000-000000000006',
    '60000000-0000-0000-0000-000000000002',
    'follow_up_scheduled', 'Follow-up scheduled for 19 Mar 2026', 'Call to confirm warehouse visit',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'
  ),
  -- L-0003 timeline
  (
    '61000000-0000-0000-0000-000000000007',
    '60000000-0000-0000-0000-000000000003',
    'created', 'Lead L-0003 created for Neha Kapoor', NULL,
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'
  ),
  -- L-0004 timeline
  (
    '61000000-0000-0000-0000-000000000008',
    '60000000-0000-0000-0000-000000000004',
    'created', 'Lead L-0004 created for Manoj Patil', NULL,
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '25 days', NOW() - INTERVAL '25 days'
  ),
  (
    '61000000-0000-0000-0000-000000000009',
    '60000000-0000-0000-0000-000000000004',
    'converted', 'Lead converted to customer', NULL,
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'
  ),
  -- L-0005 timeline
  (
    '61000000-0000-0000-0000-000000000010',
    '60000000-0000-0000-0000-000000000005',
    'created', 'Lead L-0005 created for Sharma Construction Pvt Ltd', NULL,
    '00000000-0000-0000-0000-000000000001', 'Admin User',
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'
  ),
  (
    '61000000-0000-0000-0000-000000000011',
    '60000000-0000-0000-0000-000000000005',
    'note_added', 'CAR/EAR policy for ₹50Cr highway project. Agent Krishnan introduced the lead.', 'Send proposal document',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'
  ),
  (
    '61000000-0000-0000-0000-000000000012',
    '60000000-0000-0000-0000-000000000005',
    'status_change', 'Status changed from new to proposal_sent', NULL,
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- Sample Lead Reminders
INSERT INTO lead_reminders (
  id, lead_id, reminder_type, reminder_date, note, status,
  created_by, created_by_name, created_at, updated_at
)
VALUES
  (
    '62000000-0000-0000-0000-000000000001',
    '60000000-0000-0000-0000-000000000001',
    'meeting', CURRENT_DATE + INTERVAL '1 day',
    'Meeting with Tata Motors fleet manager at Pune office',
    'pending',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'
  ),
  (
    '62000000-0000-0000-0000-000000000002',
    '60000000-0000-0000-0000-000000000002',
    'call', CURRENT_DATE,
    'Call Rajesh Gupta to schedule warehouse visit',
    'pending',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'
  ),
  (
    '62000000-0000-0000-0000-000000000003',
    '60000000-0000-0000-0000-000000000005',
    'proposal', CURRENT_DATE + INTERVAL '3 days',
    'Follow up on CAR/EAR proposal with Vikram Sharma',
    'pending',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'
  ),
  (
    '62000000-0000-0000-0000-000000000004',
    '60000000-0000-0000-0000-000000000004',
    'document', CURRENT_DATE - INTERVAL '5 days',
    'Collect RC copies from Manoj Patil',
    'done',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '12 days', NOW() - INTERVAL '5 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 12 — Sample SOPs (Standard Operating Procedures)
-- ──────────────────────────────────────────────────────────────

INSERT INTO sops (
  id, title, category, content, version, status, tags,
  created_by, created_by_name, approved_by, approved_at,
  created_at, updated_at
)
VALUES
  -- Motor Insurance SOP
  (
    '70000000-0000-0000-0000-000000000001',
    'Motor Insurance - New Policy Issuance',
    'motor',
    '1. Verify vehicle RC copy\n2. Check previous policy history\n3. Collect KYC documents (ID + Address proof)\n4. Inspect vehicle photos (5 angles)\n5. Calculate IDV and premium\n6. Generate proposal\n7. Collect payment\n8. Issue policy within 24 hours',
    1, 'active', ARRAY['motor', 'policy', 'issuance'],
    '00000000-0000-0000-0000-000000000001', 'Admin User',
    '00000000-0000-0000-0000-000000000001', NOW() - INTERVAL '30 days',
    NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'
  ),
  -- Health Insurance SOP
  (
    '70000000-0000-0000-0000-000000000002',
    'Health Insurance - Proposal Processing',
    'health',
    '1. Collect proposer details\n2. Add all family members with ages\n3. Check pre-existing conditions\n4. Verify sum insured eligibility\n5. Compare plans across insurers\n6. Schedule medical tests if required (>50 yrs or high SI)\n7. Collect payment\n8. Upload documents to insurer portal\n9. Track policy issuance status',
    1, 'active', ARRAY['health', 'proposal', 'processing'],
    '00000000-0000-0000-0000-000000000001', 'Admin User',
    '00000000-0000-0000-0000-000000000001', NOW() - INTERVAL '25 days',
    NOW() - INTERVAL '25 days', NOW() - INTERVAL '25 days'
  ),
  -- Fire Insurance SOP
  (
    '70000000-0000-0000-0000-000000000003',
    'Fire Insurance - Risk Assessment',
    'fire',
    '1. Visit property location\n2. Assess construction type (A, B, C)\n3. Check fire safety equipment\n4. Verify occupancy type\n5. Document surrounding risks\n6. Calculate sum insured based on reinstatement value\n7. Prepare risk assessment report\n8. Submit to insurer for approval\n9. Issue policy after approval',
    1, 'active', ARRAY['fire', 'risk', 'assessment'],
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    '00000000-0000-0000-0000-000000000002', NOW() - INTERVAL '20 days',
    NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'
  ),
  -- Renewal Processing SOP
  (
    '70000000-0000-0000-0000-000000000004',
    'Policy Renewal - Standard Process',
    'renewals',
    '1. Check renewal list 45 days before expiry\n2. Contact customer for renewal intent\n3. Compare premiums with other insurers\n4. Prepare renewal quote\n5. Send reminder 30 days before expiry\n6. Follow up at 15 days\n7. Collect payment before expiry\n8. Ensure no gap in coverage\n9. Send renewal confirmation to customer',
    2, 'active', ARRAY['renewal', 'process', 'retention'],
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    '00000000-0000-0000-0000-000000000002', NOW() - INTERVAL '15 days',
    NOW() - INTERVAL '20 days', NOW() - INTERVAL '15 days'
  ),
  -- Claims Intimation SOP
  (
    '70000000-0000-0000-0000-000000000005',
    'Claims - First Intimation Process',
    'claims',
    '1. Record claim intimation details\n2. Verify policy coverage\n3. Check claim admissibility\n4. Assign surveyor (if required)\n5. Send intimation to insurer within 24 hrs\n6. Guide customer on documentation\n7. Follow up for document collection\n8. Prepare claim file\n9. Track claim status weekly\n10. Update customer regularly',
    1, 'active', ARRAY['claims', 'intimation', 'process'],
    '00000000-0000-0000-0000-000000000001', 'Admin User',
    '00000000-0000-0000-0000-000000000001', NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'
  ),
  -- Draft SOP (not yet active)
  (
    '70000000-0000-0000-0000-000000000006',
    'Marine Cargo - Transit Insurance',
    'marine',
    '1. Collect shipment details\n2. Verify goods description\n3. Check transit route\n4. Assess packing condition\n5. Calculate premium based on commodity\n6. Issue open policy for frequent shippers\n7. Register specific voyage if needed\n8. Upload B/L and invoice copy\n[DRAFT - Pending review]',
    1, 'draft', ARRAY['marine', 'cargo', 'transit'],
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NULL, NULL,
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 12B — Sample Business Cases
-- ──────────────────────────────────────────────────────────────

INSERT INTO business_cases (
  id, case_number, customer_id, lob, case_type, status,
  assigned_to, priority, sla_deadline, payload,
  created_by, created_at, updated_at
)
VALUES
  -- Case 1: New policy case for existing customer
  (
    '80000000-0000-0000-0000-000000000001',
    'BCS-00001',
    '20000000-0000-0000-0000-000000000001', -- Arjun Mehta
    'motor',
    'policy',
    'done',
    '00000000-0000-0000-0000-000000000003', -- Rahul Verma
    'medium',
    NOW() + INTERVAL '7 days',
    '{"notes": "Motor insurance for new Honda City", "vehicle": "MH-01-AB-1234", "idv": 850000}'::jsonb,
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '10 days', NOW() - INTERVAL '2 days'
  ),
  -- Case 2: Renewal case
  (
    '80000000-0000-0000-0000-000000000002',
    'BCS-00002',
    '20000000-0000-0000-0000-000000000004', -- Deepa Iyer
    'fire',
    'renewal',
    'processing',
    '00000000-0000-0000-0000-000000000003',
    'high',
    NOW() + INTERVAL '3 days',
    '{"expiring_policy": "FIRE-2025-0001", "current_premium": 12500, "renewal_quote": 12800}'::jsonb,
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '1 day'
  ),
  -- Case 3: Quote request from lead
  (
    '80000000-0000-0000-0000-000000000003',
    'BCS-00003',
    '20000000-0000-0000-0000-000000000001', -- Arjun Mehta
    'health',
    'quote',
    'won',
    '00000000-0000-0000-0000-000000000002',
    'medium',
    NOW() + INTERVAL '14 days',
    '{"members": 4, "sum_insured": 500000, "quotes": [{"insurer": "Star Health", "premium": 18500}, {"insurer": "HDFC Ergo", "premium": 17200}]}'::jsonb,
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '20 days', NOW() - INTERVAL '5 days'
  ),
  -- Case 4: Endorsement request
  (
    '80000000-0000-0000-0000-000000000004',
    'BCS-00004',
    '20000000-0000-0000-0000-000000000005', -- Ravi Joshi
    'motor',
    'endorsement',
    'open',
    '00000000-0000-0000-0000-000000000003',
    'urgent',
    NOW() + INTERVAL '2 days',
    '{"policy_id": "30000000-0000-0000-0000-000000000005", "endorsement_type": "address_change", "old_address": "123 Old Street", "new_address": "456 New Avenue"}'::jsonb,
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'
  ),
  -- Case 5: Claim assistance
  (
    '80000000-0000-0000-0000-000000000005',
    'BCS-00005',
    '20000000-0000-0000-0000-000000000002', -- Priya Patel
    'motor',
    'claim',
    'processing',
    '00000000-0000-0000-0000-000000000002',
    'high',
    NOW() + INTERVAL '5 days',
    '{"claim_type": "accident", "vehicle_damage": "front_bumper", "tp_damage": false, "survey_date": "2026-03-20", "estimated_amount": 45000}'::jsonb,
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 day'
  ),
  -- Case 6: Servicing request
  (
    '80000000-0000-0000-0000-000000000006',
    'BCS-00006',
    '20000000-0000-0000-0000-000000000003', -- Rajesh Kumar
    'health',
    'servicing',
    'pending_customer',
    '00000000-0000-0000-0000-000000000003',
    'medium',
    NOW() + INTERVAL '10 days',
    '{"request_type": "e_card", "policy_id": "30000000-0000-0000-0000-000000000003", "member_name": "Rajesh Kumar", "member_id": "HL-12345"}'::jsonb,
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- Update business_cases counter
UPDATE counters SET count = GREATEST(
  (SELECT COUNT(*) FROM business_cases),
  COALESCE((SELECT count FROM counters WHERE id = 'business_cases'), 0)
) WHERE id = 'business_cases';

-- ──────────────────────────────────────────────────────────────
-- STEP 12C — Sample Campaigns
-- ──────────────────────────────────────────────────────────────

INSERT INTO campaigns (
  id, name, channel, budget, start_date, end_date, status,
  created_by, linked_policies_count, total_premium_generated, roi
)
VALUES
  (
    '90000000-0000-0000-0000-000000000001',
    'Q1 2026 Motor Insurance Drive',
    'email',
    50000.00,
    '2026-01-01', '2026-03-31',
    'completed',
    '00000000-0000-0000-0000-000000000002',
    3, 185000.00, 270.00
  ),
  (
    '90000000-0000-0000-0000-000000000002',
    'Health Insurance Awareness - Digital',
    'digital',
    75000.00,
    '2026-02-01', '2026-04-30',
    'active',
    '00000000-0000-0000-0000-000000000002',
    1, 18500.00, NULL
  ),
  (
    '90000000-0000-0000-0000-000000000003',
    'Corporate Fleet Campaign',
    'referral',
    25000.00,
    '2026-03-01', '2026-06-30',
    'active',
    '00000000-0000-0000-0000-000000000002',
    0, 0.00, NULL
  ),
  (
    '90000000-0000-0000-0000-000000000004',
    'Fire Safety Week - SME Focus',
    'walk_in',
    15000.00,
    '2026-04-15', '2026-05-15',
    'draft',
    '00000000-0000-0000-0000-000000000001',
    0, 0.00, NULL
  )
ON CONFLICT (id) DO NOTHING;

-- Link some policies to campaigns
UPDATE policies SET campaign_id = '90000000-0000-0000-0000-000000000001'
WHERE policy_number IN ('MOTOR-2026-0001', 'MOTOR-2026-0002');

UPDATE policies SET campaign_id = '90000000-0000-0000-0000-000000000002'
WHERE policy_number = 'HEALTH-2026-0001';

-- ──────────────────────────────────────────────────────────────
-- STEP 12D — Sample Proposals
-- ──────────────────────────────────────────────────────────────

INSERT INTO proposals (
  id, proposal_number, customer_id, customer_name, customer_email, customer_phone,
  policy_type, insurer_name, sum_insured, premium_quoted, premium_final,
  coverage_details, status, assigned_to, assigned_to_name,
  valid_until, notes, branch_id, created_by, created_by_name,
  created_at, updated_at
)
VALUES
  -- Converted proposal
  (
    '95000000-0000-0000-0000-000000000001',
    'PROP-2026-0001',
    '20000000-0000-0000-0000-000000000001',
    'Arjun Mehta', 'arjun.mehta@email.com', '9876543210',
    'motor', 'ICICI Lombard', 850000.00, 22000.00, 18500.00,
    'Comprehensive cover including zero depreciation, 24x7 roadside assistance, engine protection',
    'converted',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    '2026-03-15', 'Customer negotiated premium down',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '20 days', NOW() - INTERVAL '10 days'
  ),
  -- Active proposal
  (
    '95000000-0000-0000-0000-000000000002',
    'PROP-2026-0002',
    '20000000-0000-0000-0000-000000000006',
    'Vikram Singh', 'vikram.singh@email.com', '9988776655',
    'health', 'Star Health', 1000000.00, 45000.00, NULL,
    'Family floater covering 4 members, cashless hospitalization, pre-existing disease coverage after 2 years',
    'submitted',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    '2026-04-30', 'Waiting for medical test results',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '2 days'
  ),
  -- Quote requested
  (
    '95000000-0000-0000-0000-000000000003',
    'PROP-2026-0003',
    '20000000-0000-0000-0000-000000000004',
    'Deepa Iyer', 'deepa.iyer@email.com', '9123456789',
    'fire', 'Bajaj Allianz', 2500000.00, NULL, NULL,
    'Shop insurance covering fire, burglary and natural disasters. Located in commercial complex.',
    'draft',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    '2026-05-15', 'Need to visit property for risk assessment',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- Update proposals counter
UPDATE counters SET count = GREATEST(
  (SELECT COUNT(*) FROM proposals),
  COALESCE((SELECT count FROM counters WHERE id = 'proposals'), 0)
) WHERE id = 'proposals';

-- ──────────────────────────────────────────────────────────────
-- STEP 12E — Sample Claims
-- ──────────────────────────────────────────────────────────────

INSERT INTO claims (
  id, claim_number, policy_id, policy_number, customer_id, customer_name,
  claim_type, claim_amount, settled_amount, status, claim_date,
  incident_date, incident_description, incident_location,
  surveyor_name, surveyor_phone, settlement_date,
  insurer_name, insurer_claim_ref, documents, remarks,
  assigned_to, assigned_to_name, created_by, created_at, updated_at
)
VALUES
  -- Settled motor claim
  (
    '96000000-0000-0000-0000-000000000001',
    'CLM-2026-0001',
    '30000000-0000-0000-0000-000000000005',
    'MOTOR-2025-0001',
    '20000000-0000-0000-0000-000000000005',
    'Ravi Joshi',
    'own_damage', 45000.00, 42000.00, 'settled',
    '2026-02-15', '2026-02-10',
    'Vehicle damaged in parking lot collision. Front bumper and headlight damage.',
    'Phoenix Mall Parking, Pune',
    'Rajesh Surveyors', '9876543210', '2026-02-25',
    'Bajaj Allianz', 'BA-CLM-2026-12345',
    '[{"type": "fir_copy", "url": "/claims/fir_001.pdf"}, {"type": "repair_estimate", "url": "/claims/estimate_001.pdf"}]'::jsonb,
    'Claim settled with depreciation deduction',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '30 days', NOW() - INTERVAL '10 days'
  ),
  -- Under review health claim
  (
    '96000000-0000-0000-0000-000000000002',
    'CLM-2026-0002',
    '30000000-0000-0000-0000-000000000003',
    'HEALTH-2026-0001',
    '20000000-0000-0000-0000-000000000003',
    'Rajesh Kumar',
    'health', 125000.00, NULL, 'under_review',
    '2026-03-20', '2026-03-18',
    'Emergency appendectomy performed at Apollo Hospital',
    'Apollo Hospital, Mumbai',
    NULL, NULL, NULL,
    'HDFC Ergo', 'HE-CLM-2026-67890',
    '[{"type": "hospital_bills", "url": "/claims/bills_002.pdf"}, {"type": "discharge_summary", "url": "/claims/discharge_002.pdf"}]'::jsonb,
    'Waiting for insurer approval',
    '00000000-0000-0000-0000-000000000002', 'Priya Sharma',
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '2 days'
  ),
  -- Newly registered claim
  (
    '96000000-0000-0000-0000-000000000003',
    'CLM-2026-0003',
    '30000000-0000-0000-0000-000000000004',
    'FIRE-2025-0001',
    '20000000-0000-0000-0000-000000000004',
    'Deepa Iyer',
    'fire', 250000.00, NULL, 'registered',
    CURRENT_DATE, CURRENT_DATE - 1,
    'Minor fire in warehouse due to short circuit. Stock damage assessment pending.',
    'Warehouse, Thane',
    NULL, NULL, NULL,
    'United India', 'UI-CLM-2026-11111',
    '[]'::jsonb,
    'Surveyor to be appointed',
    NULL, NULL,
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- Update claims counter
UPDATE counters SET count = GREATEST(
  (SELECT COUNT(*) FROM claims),
  COALESCE((SELECT count FROM counters WHERE id = 'claims'), 0)
) WHERE id = 'claims';

-- ──────────────────────────────────────────────────────────────
-- STEP 12F — Sample Invoices
-- ──────────────────────────────────────────────────────────────

INSERT INTO invoices (
  id, invoice_number, customer_id, customer_name, policy_id, policy_number,
  subtotal, tax_rate, tax_amount, discount, total_amount, paid_amount, balance_due,
  invoice_date, due_date, paid_date, status,
  payment_method, payment_reference, notes, terms,
  insurer_name, branch_id, created_by, created_at, updated_at
)
VALUES
  -- Paid invoice
  (
    '97000000-0000-0000-0000-000000000001',
    'INV-2026-0001',
    '20000000-0000-0000-0000-000000000001',
    'Arjun Mehta',
    '30000000-0000-0000-0000-000000000001',
    'MOTOR-2026-0001',
    15678.00, 18.00, 2822.04, 0.00, 18500.04, 18500.04, 0.00,
    '2026-03-01', '2026-03-15', '2026-03-10',
    'paid',
    'online', 'UPI-REF-789456',
    'Motor insurance premium for Honda City',
    'Payment due within 15 days',
    'ICICI Lombard',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '15 days', NOW() - INTERVAL '10 days'
  ),
  -- Partially paid invoice
  (
    '97000000-0000-0000-0000-000000000002',
    'INV-2026-0002',
    '20000000-0000-0000-0000-000000000002',
    'Priya Patel',
    '30000000-0000-0000-0000-000000000002',
    'MOTOR-2026-0002',
    22881.00, 18.00, 4118.58, 0.00, 26999.58, 15000.00, 11999.58,
    '2026-03-05', '2026-03-20', NULL,
    'partially_paid',
    'cheque', 'CHQ-123456',
    'Motor insurance premium - instalment option availed',
    'Balance payment due by 20th March',
    'TATA AIG',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '12 days', NOW() - INTERVAL '5 days'
  ),
  -- Overdue invoice
  (
    '97000000-0000-0000-0000-000000000003',
    'INV-2026-0003',
    '20000000-0000-0000-0000-000000000004',
    'Deepa Iyer',
    '30000000-0000-0000-0000-000000000004',
    'FIRE-2025-0001',
    10593.00, 18.00, 1906.74, 0.00, 12499.74, 0.00, 12499.74,
    '2026-02-01', '2026-02-15', NULL,
    'overdue',
    NULL, NULL,
    'Renewal premium for shop insurance',
    'Payment overdue - immediate action required',
    'United India',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '45 days', NOW() - INTERVAL '30 days'
  ),
  -- Draft invoice
  (
    '97000000-0000-0000-0000-000000000004',
    'INV-2026-0004',
    '20000000-0000-0000-0000-000000000001',
    'Arjun Mehta',
    '30000000-0000-0000-0000-000000000001',
    'HEALTH-2026-0001',
    15678.00, 18.00, 2822.04, 1000.00, 17500.04, 0.00, 17500.04,
    CURRENT_DATE, CURRENT_DATE + INTERVAL '15 days', NULL,
    'draft',
    NULL, NULL,
    'Health insurance family floater - awaiting customer confirmation',
    'Early bird discount applied',
    'HDFC Ergo',
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day'
  )
ON CONFLICT (id) DO NOTHING;

-- Update invoices counter
UPDATE counters SET count = GREATEST(
  (SELECT COUNT(*) FROM invoices),
  COALESCE((SELECT count FROM counters WHERE id = 'invoices'), 0)
) WHERE id = 'invoices';

-- ──────────────────────────────────────────────────────────────
-- STEP 12G — Sample Commissions (Actual Records)
-- ──────────────────────────────────────────────────────────────

INSERT INTO commissions (
  id, policy_id, policy_number, customer_id, customer_name,
  premium_amount, commission_amount, commission_type, commission_value,
  insurer_name, status, approved_by, approved_at, paid_at, notes,
  created_by, created_at, updated_at
)
VALUES
  -- Approved commission
  (
    '98000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'MOTOR-2026-0001',
    '20000000-0000-0000-0000-000000000001',
    'Arjun Mehta',
    18500.00, 1850.00, 'percentage', 10.00,
    'ICICI Lombard', 'approved',
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '10 days', NULL,
    'Standard motor commission at 10%',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '15 days', NOW() - INTERVAL '10 days'
  ),
  -- Pending commission
  (
    '98000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000002',
    'MOTOR-2026-0002',
    '20000000-0000-0000-0000-000000000002',
    'Priya Patel',
    27000.00, 2700.00, 'percentage', 10.00,
    'TATA AIG', 'pending',
    NULL, NULL, NULL,
    'Awaiting manager approval',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '12 days', NOW() - INTERVAL '5 days'
  ),
  -- Paid commission
  (
    '98000000-0000-0000-0000-000000000003',
    '30000000-0000-0000-0000-000000000003',
    'HEALTH-2026-0001',
    '20000000-0000-0000-0000-000000000003',
    'Rajesh Kumar',
    18500.00, 4200.00, 'flat', 4200.00,
    'HDFC Ergo', 'paid',
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '20 days',
    NOW() - INTERVAL '15 days',
    'Flat commission as per special agreement',
    '00000000-0000-0000-0000-000000000002',
    NOW() - INTERVAL '25 days', NOW() - INTERVAL '15 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 12H — Sample Service Tickets
-- ──────────────────────────────────────────────────────────────

INSERT INTO service_tickets (
  id, ticket_number, customer_id, policy_id, category, priority, status,
  owner_id, sla_deadline, internal_notes, customer_notes,
  created_by, created_at, updated_at
)
VALUES
  (
    '99000000-0000-0000-0000-000000000001',
    'TKT-2026-0001',
    '20000000-0000-0000-0000-000000000003',
    '30000000-0000-0000-0000-000000000003',
    'ecard_request', 'high', 'in_progress',
    '00000000-0000-0000-0000-000000000003',
    NOW() + INTERVAL '2 days',
    'Customer requested e-card for hospitalization',
    'Need e-card urgently for scheduled surgery tomorrow',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '1 day', NOW() - INTERVAL '12 hours'
  ),
  (
    '99000000-0000-0000-0000-000000000002',
    'TKT-2026-0002',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'address_correction', 'medium', 'open',
    NULL,
    NOW() + INTERVAL '5 days',
    'RC address mismatch needs correction in policy',
    'Please update my address to match my new RC',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'
  ),
  (
    '99000000-0000-0000-0000-000000000003',
    'TKT-2026-0003',
    '20000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000002',
    'claim_assistance', 'urgent', 'resolved',
    '00000000-0000-0000-0000-000000000002',
    NOW() + INTERVAL '1 day',
    'Guided customer through claim registration process',
    'Need help filing claim for recent accident',
    '00000000-0000-0000-0000-000000000003',
    NOW() - INTERVAL '5 days', NOW() - INTERVAL '3 days'
  )
ON CONFLICT (id) DO NOTHING;

-- Update service_tickets counter
UPDATE counters SET count = GREATEST(
  (SELECT COUNT(*) FROM service_tickets),
  COALESCE((SELECT count FROM counters WHERE id = 'service_tickets'), 0)
) WHERE id = 'service_tickets';

-- ──────────────────────────────────────────────────────────────
-- STEP 12I — Sample Documents
-- ──────────────────────────────────────────────────────────────

INSERT INTO documents (
  id, customer_id, policy_id, document_type, file_name, file_path, file_url,
  file_size, mime_type, uploaded_by, uploaded_by_name,
  created_at, updated_at
)
VALUES
  (
    '91000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'policy_copy',
    'MOTOR-2026-0001_Policy.pdf',
    'policies/MOTOR-2026-0001/policy.pdf',
    'http://localhost:8000/storage/v1/object/sign/documents/policies/MOTOR-2026-0001/policy.pdf',
    245760, 'application/pdf',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days'
  ),
  (
    '91000000-0000-0000-0000-000000000002',
    '20000000-0000-0000-0000-000000000001',
    NULL,
    'kyc_document',
    'Arjun_Mehta_Aadhaar.pdf',
    'customers/20000000-0000-0000-0000-000000000001/aadhaar.pdf',
    'http://localhost:8000/storage/v1/object/sign/documents/customers/20000000-0000-0000-0000-000000000001/aadhaar.pdf',
    102400, 'application/pdf',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'
  ),
  (
    '91000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000002',
    '30000000-0000-0000-0000-000000000002',
    'vehicle_rc',
    'Priya_Patel_RC.pdf',
    'policies/MOTOR-2026-0002/rc.pdf',
    'http://localhost:8000/storage/v1/object/sign/documents/policies/MOTOR-2026-0002/rc.pdf',
    153600, 'application/pdf',
    '00000000-0000-0000-0000-000000000003', 'Rahul Verma',
    NOW() - INTERVAL '12 days', NOW() - INTERVAL '12 days'
  )
ON CONFLICT (id) DO NOTHING;

-- ──────────────────────────────────────────────────────────────
-- STEP 12J — Sample Audit Logs
-- ──────────────────────────────────────────────────────────────

INSERT INTO audit_logs (user_id, user_name, user_role, action, module, details, target_id, target_type)
SELECT * FROM (VALUES
  (
    '00000000-0000-0000-0000-000000000001'::UUID, 'Admin User', 'admin',
    'login', 'auth', 'Admin logged in', NULL::UUID, NULL::TEXT
  ),
  (
    '00000000-0000-0000-0000-000000000002'::UUID, 'Priya Sharma', 'manager',
    'create', 'customer', 'Created customer Arjun Mehta (C-0001)',
    '20000000-0000-0000-0000-000000000001'::UUID, 'customer'
  ),
  (
    '00000000-0000-0000-0000-000000000002'::UUID, 'Priya Sharma', 'manager',
    'create', 'policy', 'Created policy MOTOR-2026-0001 for Arjun Mehta',
    '30000000-0000-0000-0000-000000000001'::UUID, 'policy'
  ),
  (
    '00000000-0000-0000-0000-000000000003'::UUID, 'Rahul Verma', 'employee',
    'update', 'premium', 'Collected premium ₹18500 for MOTOR-2026-0001',
    '40000000-0000-0000-0000-000000000001'::UUID, 'premium'
  ),
  (
    '00000000-0000-0000-0000-000000000001'::UUID, 'Admin User', 'admin',
    'update', 'policy', 'Verified policy MOTOR-2026-0001',
    '30000000-0000-0000-0000-000000000001'::UUID, 'policy'
  )
) AS v(user_id, user_name, user_role, action, module, details, target_id, target_type)
WHERE NOT EXISTS (
  SELECT 1 FROM audit_logs a
  WHERE a.user_id = v.user_id AND a.action = v.action AND a.module = v.module AND a.details = v.details
);

-- ──────────────────────────────────────────────────────────────
-- STEP 13 — Verify seed completed
-- ──────────────────────────────────────────────────────────────

DO $$
DECLARE
  user_count       INTEGER;
  customer_count   INTEGER;
  policy_count     INTEGER;
  premium_count    INTEGER;
  commission_count INTEGER;
  rule_count       INTEGER;
  lead_count       INTEGER;
  reminder_count   INTEGER;
  sop_count        INTEGER;
  case_count       INTEGER;
  campaign_count   INTEGER;
  proposal_count   INTEGER;
  claim_count      INTEGER;
  invoice_count    INTEGER;
  ticket_count     INTEGER;
  document_count   INTEGER;
BEGIN
  SELECT COUNT(*) INTO user_count       FROM public.users;
  SELECT COUNT(*) INTO customer_count   FROM customers;
  SELECT COUNT(*) INTO policy_count     FROM policies;
  SELECT COUNT(*) INTO premium_count    FROM premiums;
  SELECT COUNT(*) INTO commission_count FROM commissions;
  SELECT COUNT(*) INTO rule_count       FROM commission_rules;
  SELECT COUNT(*) INTO lead_count       FROM sales_leads;
  SELECT COUNT(*) INTO reminder_count   FROM lead_reminders;
  SELECT COUNT(*) INTO sop_count        FROM sops;
  SELECT COUNT(*) INTO case_count       FROM business_cases;
  SELECT COUNT(*) INTO campaign_count   FROM campaigns;
  SELECT COUNT(*) INTO proposal_count   FROM proposals;
  SELECT COUNT(*) INTO claim_count      FROM claims;
  SELECT COUNT(*) INTO invoice_count    FROM invoices;
  SELECT COUNT(*) INTO ticket_count     FROM service_tickets;
  SELECT COUNT(*) INTO document_count   FROM documents;

  RAISE NOTICE '==============================================';
  RAISE NOTICE 'SEED COMPLETE';
  RAISE NOTICE '  Users:            %', user_count;
  RAISE NOTICE '  Customers:        %', customer_count;
  RAISE NOTICE '  Policies:         %', policy_count;
  RAISE NOTICE '  Premiums:         %', premium_count;
  RAISE NOTICE '  Commissions:      %', commission_count;
  RAISE NOTICE '  Commission Rules: %', rule_count;
  RAISE NOTICE '  Sales Leads:      %', lead_count;
  RAISE NOTICE '  Lead Reminders:   %', reminder_count;
  RAISE NOTICE '  SOPs:             %', sop_count;
  RAISE NOTICE '  Business Cases:   %', case_count;
  RAISE NOTICE '  Campaigns:        %', campaign_count;
  RAISE NOTICE '  Proposals:        %', proposal_count;
  RAISE NOTICE '  Claims:           %', claim_count;
  RAISE NOTICE '  Invoices:         %', invoice_count;
  RAISE NOTICE '  Service Tickets:  %', ticket_count;
  RAISE NOTICE '  Documents:        %', document_count;
  RAISE NOTICE '==============================================';
  RAISE NOTICE 'Login credentials:';
  RAISE NOTICE '  admin@bpaf.com    / Admin@123456   (role: admin)';
  RAISE NOTICE '  manager@bpaf.com  / Manager@123456 (role: manager)';
  RAISE NOTICE '  employee@bpaf.com / Employee@123456 (role: employee)';
  RAISE NOTICE '==============================================';
END $$;
