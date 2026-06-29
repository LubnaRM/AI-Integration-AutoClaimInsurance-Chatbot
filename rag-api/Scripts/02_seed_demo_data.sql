-- Structured seed data (run after EF migrations)
-- Customers, claims, and parts catalog for demo scenarios

INSERT INTO customers (id, name, policy_number, created_at)
VALUES
  ('11111111-1111-1111-1111-111111111101', 'Jane Smith', 'POL-2024-001234', NOW()),
  ('11111111-1111-1111-1111-111111111102', 'Robert Johnson', 'POL-2024-005678', NOW()),
  ('11111111-1111-1111-1111-111111111103', 'John Doe', 'POL-2024-009999', NOW())
ON CONFLICT (policy_number) DO NOTHING;

INSERT INTO claims (id, customer_id, incident_type, vehicle_year, vehicle_make, vehicle_model, damaged_part, claim_amount_requested, amount_paid, status, claim_date)
VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', 'collision', 2021, 'Ford', 'Mustang', 'rear bumper', 4500.00, 4200.00, 'paid', '2023-08-12'),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', 'weather', 2021, 'Ford', 'Mustang', 'windshield', 680.00, 430.00, 'paid', '2024-02-03'),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111102', 'collision', 2019, 'Honda', 'CR-V', 'driver door', 3200.00, 2800.00, 'paid', '2024-05-20')
ON CONFLICT (id) DO NOTHING;

INSERT INTO parts_catalog (id, part_code, description, make, model, year_from, year_to, aftermarket_value, notes)
VALUES
  ('33333333-3333-3333-3333-333333333301', 'MB-FB-2021', 'Front bumper assembly — aftermarket (Ford Mustang 2021-2023)', 'Ford', 'Mustang', 2021, 2023, 3200.00, 'Includes primer-ready cover, reinforcement bar not included. CAPA-certified aftermarket.'),
  ('33333333-3333-3333-3333-333333333302', 'MB-RB-2021', 'Rear bumper assembly — aftermarket (Ford Mustang 2021-2023)', 'Ford', 'Mustang', 2021, 2023, 2800.00, 'Aftermarket equivalent per company parts guideline.'),
  ('33333333-3333-3333-3333-333333333303', 'TY-WB-2021', 'Windshield — aftermarket (Toyota Camry 2021)', 'Toyota', 'Camry', 2021, 2021, 450.00, 'OEM-equivalent glass per approved vendor list.')
ON CONFLICT (part_code) DO NOTHING;
