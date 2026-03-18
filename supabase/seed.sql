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
-- STEP 12 — Sample Audit Logs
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
BEGIN
  SELECT COUNT(*) INTO user_count       FROM public.users;
  SELECT COUNT(*) INTO customer_count   FROM customers;
  SELECT COUNT(*) INTO policy_count     FROM policies;
  SELECT COUNT(*) INTO premium_count    FROM premiums;
  SELECT COUNT(*) INTO commission_count FROM commissions;
  SELECT COUNT(*) INTO rule_count       FROM commission_rules;
  SELECT COUNT(*) INTO lead_count       FROM sales_leads;
  SELECT COUNT(*) INTO reminder_count   FROM lead_reminders;

  RAISE NOTICE '==============================================';
  RAISE NOTICE 'SEED COMPLETE';
  RAISE NOTICE '  Users:            %', user_count;
  RAISE NOTICE '  Customers:        %', customer_count;
  RAISE NOTICE '  Policies:         %', policy_count;
  RAISE NOTICE '  Premiums:         %', premium_count;
  RAISE NOTICE '  Commissions:      % (auto via trigger)', commission_count;
  RAISE NOTICE '  Commission Rules: %', rule_count;
  RAISE NOTICE '  Sales Leads:      %', lead_count;
  RAISE NOTICE '  Lead Reminders:   %', reminder_count;
  RAISE NOTICE '==============================================';
  RAISE NOTICE 'Login credentials:';
  RAISE NOTICE '  admin@bpaf.com    / Admin@123456   (role: admin)';
  RAISE NOTICE '  manager@bpaf.com  / Manager@123456 (role: manager)';
  RAISE NOTICE '  employee@bpaf.com / Employee@123456 (role: employee)';
  RAISE NOTICE '==============================================';
END $$;
