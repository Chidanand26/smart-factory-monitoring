/*
  # Smart Factory Machine & Sensor Monitoring System

  1. New Tables
    - `machines` - Core machine registry with name and location
    - `operators` - Plant operators with experience level and machine assignment
    - `sensors` - Sensor catalog with type and accuracy
    - `machine_sensor_map` - Many-to-many: which sensors are installed on which machines
    - `machine_status` - Real-time status, temperature, and last updated timestamp

  2. Relationships
    - operators.machine_id -> machines.id (each operator assigned to one machine)
    - machine_sensor_map.machine_id -> machines.id
    - machine_sensor_map.sensor_id -> sensors.id
    - machine_status.machine_id -> machines.id (one-to-one, latest status per machine)

  3. Security
    - RLS enabled on all tables
    - Policies allow authenticated AND anon access (demo project, no auth required)

  4. Seed Data
    - 6 machines across factory floor zones
    - 8 operators with varying experience
    - 5 sensor types
    - Machine-sensor mappings
    - Initial machine statuses
*/

-- ─────────────────────────────────────────────
-- TABLES
-- ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS machines (
  id            serial PRIMARY KEY,
  machine_name  text    NOT NULL,
  location      text    NOT NULL,
  created_at    timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operators (
  id            serial PRIMARY KEY,
  operator_name text    NOT NULL,
  experience    int     NOT NULL DEFAULT 1,  -- years
  machine_id    int     REFERENCES machines(id) ON DELETE SET NULL,
  created_at    timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sensors (
  id            serial PRIMARY KEY,
  sensor_type   text    NOT NULL,
  accuracy      numeric(5,2) NOT NULL DEFAULT 0.95,
  created_at    timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS machine_sensor_map (
  id                serial PRIMARY KEY,
  machine_id        int  NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  sensor_id         int  NOT NULL REFERENCES sensors(id)  ON DELETE CASCADE,
  installation_date date NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS machine_status (
  id           serial PRIMARY KEY,
  machine_id   int  NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  status       text NOT NULL DEFAULT 'Idle',   -- Running | Idle | Fault
  temperature  numeric(5,2) NOT NULL DEFAULT 25.0,
  vibration    numeric(5,3) NOT NULL DEFAULT 0.0,
  last_updated timestamptz  DEFAULT now()
);

-- ─────────────────────────────────────────────
-- RLS
-- ─────────────────────────────────────────────

ALTER TABLE machines           ENABLE ROW LEVEL SECURITY;
ALTER TABLE operators          ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensors            ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_sensor_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_status     ENABLE ROW LEVEL SECURITY;

-- Allow full access to anon for this DBMS demo project
CREATE POLICY "Public read machines"           ON machines           FOR SELECT TO anon USING (true);
CREATE POLICY "Public insert machines"         ON machines           FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Public update machines"         ON machines           FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public delete machines"         ON machines           FOR DELETE TO anon USING (true);

CREATE POLICY "Public read operators"          ON operators          FOR SELECT TO anon USING (true);
CREATE POLICY "Public insert operators"        ON operators          FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Public update operators"        ON operators          FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public delete operators"        ON operators          FOR DELETE TO anon USING (true);

CREATE POLICY "Public read sensors"            ON sensors            FOR SELECT TO anon USING (true);
CREATE POLICY "Public insert sensors"          ON sensors            FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Public update sensors"          ON sensors            FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public delete sensors"          ON sensors            FOR DELETE TO anon USING (true);

CREATE POLICY "Public read machine_sensor_map" ON machine_sensor_map FOR SELECT TO anon USING (true);
CREATE POLICY "Public insert machine_sensor_map" ON machine_sensor_map FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Public update machine_sensor_map" ON machine_sensor_map FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public delete machine_sensor_map" ON machine_sensor_map FOR DELETE TO anon USING (true);

CREATE POLICY "Public read machine_status"     ON machine_status     FOR SELECT TO anon USING (true);
CREATE POLICY "Public insert machine_status"   ON machine_status     FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Public update machine_status"   ON machine_status     FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Public delete machine_status"   ON machine_status     FOR DELETE TO anon USING (true);

-- ─────────────────────────────────────────────
-- SEED DATA
-- ─────────────────────────────────────────────

INSERT INTO machines (machine_name, location) VALUES
  ('CNC Lathe ML-300',       'Zone A - Machining'),
  ('Robotic Arm RA-500',     'Zone B - Assembly'),
  ('Conveyor Belt CB-100',   'Zone C - Transport'),
  ('Welding Robot WR-200',   'Zone D - Welding'),
  ('Hydraulic Press HP-750', 'Zone E - Forming'),
  ('Packaging Unit PU-400',  'Zone F - Packaging')
ON CONFLICT DO NOTHING;

INSERT INTO operators (operator_name, experience, machine_id) VALUES
  ('Rajesh Kumar',    8,  1),
  ('Priya Sharma',    5,  2),
  ('Amit Patel',      3,  3),
  ('Sunita Rao',     12,  4),
  ('Vikram Singh',    6,  5),
  ('Meena Nair',      2,  6),
  ('Deepak Joshi',    9,  NULL),
  ('Kavya Reddy',     4,  NULL)
ON CONFLICT DO NOTHING;

INSERT INTO sensors (sensor_type, accuracy) VALUES
  ('Temperature Sensor',  0.98),
  ('Vibration Sensor',    0.95),
  ('Pressure Sensor',     0.97),
  ('Proximity Sensor',    0.99),
  ('Current Sensor',      0.96)
ON CONFLICT DO NOTHING;

INSERT INTO machine_sensor_map (machine_id, sensor_id, installation_date) VALUES
  (1, 1, '2025-01-10'),
  (1, 2, '2025-01-10'),
  (2, 1, '2025-02-15'),
  (2, 4, '2025-02-15'),
  (3, 4, '2025-03-01'),
  (3, 5, '2025-03-01'),
  (4, 1, '2025-01-20'),
  (4, 2, '2025-01-20'),
  (4, 3, '2025-01-20'),
  (5, 1, '2025-04-05'),
  (5, 3, '2025-04-05'),
  (6, 1, '2025-05-01'),
  (6, 5, '2025-05-01')
ON CONFLICT DO NOTHING;

INSERT INTO machine_status (machine_id, status, temperature, vibration, last_updated) VALUES
  (1, 'Running', 65.2, 1.8, now()),
  (2, 'Running', 72.5, 2.3, now()),
  (3, 'Idle',    45.0, 0.2, now()),
  (4, 'Fault',   91.3, 5.7, now()),
  (5, 'Running', 58.8, 1.2, now()),
  (6, 'Idle',    38.5, 0.1, now())
ON CONFLICT DO NOTHING;
