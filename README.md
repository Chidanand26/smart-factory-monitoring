# Smart Factory Machine & Sensor Monitoring System

## DBMS Mini Project — Automation & Robotics Industrial Application

---

## Project Overview

A full-stack industrial monitoring system demonstrating:
- SQL relational database operations (PostgreSQL/Supabase)
- NoSQL document storage (MongoDB Atlas)
- Real-time simulation of factory operations
- CRUD operations across both databases
- Industrial visualization dashboard

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Vite)                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐│
│  │ Factory Floor │  │  Dashboard   │  │  SQL Lab │ NoSQL Lab    ││
│  │  (6 Machines) │  │ (Charts/Stats)│  │ (Query Interface)       ││
│  └───────┬───────┘  └──────┬───────┘  └───────────┬──────────────┘│
└──────────┼─────────────────┼─────────────────────┼──────────────┘
           │                 │                     │
           ▼                 ▼                     ▼
┌──────────────────────────────────────────────────────────────────┐
│                     Supabase Backend                              │
│  ┌─────────────────────┐    ┌────────────────────────────────────┐│
│  │   PostgreSQL (SQL)  │    │   Edge Function: mongodb            ││
│  │                     │    │   (Proxies to MongoDB Atlas)        ││
│  │ • machines          │    │                                    ││
│  │ • operators         │    │   POST   → insertOne()             ││
│  │ • sensors           │    │   GET    → find(), aggregate()     ││
│  │ • machine_sensor_map│    │   DELETE → deleteMany()            ││
│  │ • machine_status    │    │                                    ││
│  └──────────┬──────────┘    └──────────────┬─────────────────────┘│
└─────────────┼───────────────────────────────┼─────────────────────┘
              │                               ▼
              │                    ┌─────────────────────────┐
              │                    │   MongoDB Atlas (NoSQL) │
              │                    │                         │
              │                    │   sensor_logs           │
              │                    │   (time-series data)    │
              │                    └─────────────────────────┘
              │
              ▼
     Direct Supabase SDK calls
```

---

## Database Schemas

### PostgreSQL (Supabase) — Relational Tables

#### 1. `machines`
| Column | Type | Description |
|--------|------|-------------|
| id | serial PK | Machine identifier |
| machine_name | text | e.g., "CNC Lathe ML-300" |
| location | text | e.g., "Zone A - Machining" |
| created_at | timestamptz | Record creation time |

**Current Data:**
| id | machine_name | location |
|----|--------------|----------|
| 1 | CNC Lathe ML-300 | Zone A - Machining |
| 2 | Robotic Arm RA-500 | Zone B - Assembly |
| 3 | Conveyor Belt CB-100 | Zone C - Transport |
| 4 | Welding Robot WR-200 | Zone D - Welding |
| 5 | Hydraulic Press HP-750 | Zone E - Forming |
| 6 | Packaging Unit PU-400 | Zone F - Packaging |

---

#### 2. `operators`
| Column | Type | Description |
|--------|------|-------------|
| id | serial PK | Operator identifier |
| operator_name | text | Operator's name |
| experience | int | Years of experience |
| machine_id | int FK | Assigned machine (nullable) |
| created_at | timestamptz | Record creation time |

**Current Data:**
| id | operator_name | experience | machine_id |
|----|---------------|------------|------------|
| 1 | Rajesh Kumar | 8 | NULL |
| 2 | Priya Sharma | 5 | 1 |
| 3 | Amit Patel | 3 | 3 |
| 4 | Sunita Rao | 12 | 4 |
| 5 | Vikram Singh | 6 | 5 |
| 6 | Meena Nair | 2 | 6 |
| 7 | Deepak Joshi | 9 | NULL |
| 8 | Kavya Reddy | 4 | 2 |

---

#### 3. `sensors`
| Column | Type | Description |
|--------|------|-------------|
| id | serial PK | Sensor identifier |
| sensor_type | text | e.g., "Temperature Sensor" |
| accuracy | numeric(5,2) | Sensor accuracy (0-1) |
| created_at | timestamptz | Record creation time |

**Current Data:**
| id | sensor_type | accuracy |
|----|-------------|----------|
| 1 | Temperature Sensor | 0.98 |
| 2 | Vibration Sensor | 0.95 |
| 3 | Pressure Sensor | 0.97 |
| 4 | Proximity Sensor | 0.99 |
| 5 | Current Sensor | 0.96 |

---

#### 4. `machine_sensor_map` (Junction Table)
| Column | Type | Description |
|--------|------|-------------|
| id | serial PK | Map identifier |
| machine_id | int FK → machines | Machine reference |
| sensor_id | int FK → sensors | Sensor reference |
| installation_date | date | When sensor was installed |

**Sample Mapping:**
- Machine 1 (CNC Lathe): Temperature + Vibration sensors
- Machine 2 (Robotic Arm): Temperature + Proximity sensors
- Machine 4 (Welding Robot): Temperature + Vibration + Pressure sensors

---

#### 5. `machine_status` (Real-time Status)
| Column | Type | Description |
|--------|------|-------------|
| id | serial PK | Status record ID |
| machine_id | int FK → machines | Machine reference |
| status | text | 'Running', 'Idle', or 'Fault' |
| temperature | numeric(5,2) | Current temperature (°C) |
| vibration | numeric(5,3) | Current vibration (m/s²) |
| last_updated | timestamptz | Last update timestamp |

---

### MongoDB Atlas — Document Collection

#### `sensor_logs` Collection

```json
{
  "_id": ObjectId("..."),
  "machineId": 1,
  "machineName": "CNC Lathe ML-300",
  "temperature": 72.4,
  "vibration": 2.31,
  "pressure": 3.14,
  "status": "Running",
  "timestamp": "2026-05-26T10:00:00.000Z"
}
```

**Purpose:** Time-series sensor readings logged every 5 seconds

---

## Application Screens

### 1. Factory Floor (`/` or Nav: Factory Floor)
**What it shows:**
- 6 machine cards in a responsive grid
- Each card displays: name, location, status (color-coded), temperature, vibration, assigned operator, installed sensors
- Live indicator and refresh button

**How to use:**
1. **View status** — Green = Running, Yellow = Idle, Red = Fault
2. **Click any machine** — Opens modal for detailed view
3. **In modal:**
   - Change machine status (Running/Idle/Fault)
   - Assign/reassign operator
   - Click "Save Changes" — updates PostgreSQL database

**Database Operations:**
- `SELECT` machines, operators, sensors, status
- `UPDATE` machine_status (status field)
- `UPDATE` operators (machine_id assignment)

---

### 2. Dashboard (Nav: Dashboard)
**What it shows:**
- **KPI Cards:** Total machines, Running count, Fault count, Avg temperature
- **Pie Chart:** Machine status distribution (SVG)
- **Line Chart:** Average temperature trend (last 20 readings)
- **Active Alerts:** Machines with overheating or high vibration
- **MongoDB Aggregation Table:** Per-machine avg temp, max vibration, fault count
- **Recent Sensor Logs:** Live feed from MongoDB

**Database Operations:**
- PostgreSQL: `SELECT` with aggregations
- MongoDB: `aggregate()` pipeline, `find()` for logs

---

### 3. SQL Lab (Nav: SQL Lab)
**What it shows:**
- 9 preset SQL queries demonstrating:
  - `SELECT` — basic retrieval
  - `JOIN` — machines + operators
  - `LEFT JOIN` — include nulls
  - `GROUP BY` — count sensors per machine
  - `ORDER BY` — sort by temperature
  - `WHERE` — filter high temperature
  - `Aggregate functions` — AVG, MAX, COUNT

**How to use:**
1. **Click any preset button** — automatically runs that query
2. Results displayed in table format with row count and execution time
3. **Or type custom SQL** in the editor and click "Run Query"
4. **Expand Schema Reference** — see CREATE TABLE, INSERT, UPDATE examples

**Queries Demonstrated:**
```
Query 1: All Machines (SELECT, ORDER BY)
Query 2: Machines with Operators (LEFT JOIN)
Query 3: Machine Status Overview (JOIN, ORDER BY DESC)
Query 4: Sensors per Machine (JOIN, GROUP BY, COUNT)
Query 5: Installed Sensors Detail (Multi-table JOIN)
Query 6: High Temperature Machines (WHERE > 70)
Query 7: Experienced Operators (WHERE >= 5)
Query 8: Avg Temp by Status (GROUP BY, AVG, MAX)
Query 9: Full Allocation (5-table JOIN with STRING_AGG)
```

---

### 4. NoSQL Lab (Nav: NoSQL Lab)
**What it shows:**
- Document count in MongoDB
- 5 MongoDB operations:
  1. `find({}).sort().limit()` — list recent logs
  2. `find({ $or: [temp > 80, vib > 4] })` — abnormal readings
  3. `find({ status: "Fault" })` — fault records
  4. `aggregate($group)` — machine-wise stats
  5. `aggregate($group)` — status counts
- Delete operation to clean old logs

**How to use:**
1. **Click any operation button** — executes against MongoDB
2. Results shown in table with document count and response time
3. **Click "Delete Old Logs"** — removes logs older than 1 hour
4. **Expand MongoDB Reference** — see schema, insert, update, delete examples

---

## Simulation System

**What it does:**
- Every 5 seconds, generates realistic sensor values:
  - **Running machines:** temp 55-95°C, vibration 1.0-3.5 m/s²
  - **Idle machines:** temp 30-50°C, vibration 0.0-0.5 m/s²
  - **Fault machines:** temp 82-100°C, vibration 4.5-7.5 m/s²

**Database writes:**
1. **PostgreSQL:** Updates `machine_status` table (temperature, vibration, last_updated)
2. **MongoDB:** Inserts new document into `sensor_logs` collection

**Alert logic:**
- Temperature > 85°C → "Overheating Alert"
- Vibration > 5.0 → "Severe Vibration Warning"
- Temperature > 75°C → "High Temperature Warning"
- Vibration > 3.5 → "Maintenance Warning"

---

## Database Connection Status

### PostgreSQL (Supabase) — FULLY WORKING
- **Status:** CONNECTED
- **Tables:** 5 tables with RLS enabled
- **Rows:** 6 machines, 8 operators, 5 sensors, 13 mappings, 6 status records
- **How it works:** Already configured via connection string in `.env`

### MongoDB Atlas — FALLBACK MODE
- **Status:** Using localStorage fallback (MongoDB URI needs valid credentials)
- **Current behavior:** Sensor logs are saved to browser localStorage (works for demo)
- **To enable real MongoDB:**
  1. Create free cluster at https://www.mongodb.com/cloud/atlas
  2. Create database user (remember username/password)
  3. Get connection string from Atlas
  4. **Tell the assistant:** "Set MONGODB_URI to mongodb+srv://username:password@cluster.mongodb.net"
  5. The assistant can configure it for you via the available tools

---

## How Everything Works (Without Dashboard Access)

You DON'T need Supabase Dashboard access. Here's how to use each feature:

### PostgreSQL — Already Working
The app connects directly to PostgreSQL using credentials in `.env`:
```
VITE_SUPABASE_URL=https://qnomasphzlqgumdydhdm.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
```

**Test it yourself:**
1. Run `npm run dev`
2. Open the app in browser
3. Go to "SQL Lab" → Click any query button → See real data from PostgreSQL

### MongoDB — Fallback Mode
The app automatically falls back to localStorage when MongoDB is unavailable.
This means:
- Sensor logs are still saved (in browser storage)
- All NoSQL Lab features work
- Dashboard aggregations work
- Perfect for presentations and demos

**To check current status:**
- NoSQL Lab shows "X documents in sensor_logs"
- These are stored in localStorage (works offline too!)

### Query PostgreSQL Directly (CLI)
If you have `psql` installed, you can connect directly:
```bash
# Connection string is available in the Supabase secrets
# Or use the Supabase REST API via curl:
curl "https://qnomasphzlqgumdydhdm.supabase.co/rest/v1/machines?select=*" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer YOUR_ANON_KEY"
```

### Query MongoDB Edge Function (CLI)
```bash
# Test the Edge Function (shows MongoDB status):
curl "https://qnomasphzlqgumdydhdm.supabase.co/functions/v1/mongodb?action=list&limit=5"

# If MongoDB is configured, this returns JSON logs
# If not configured, it shows localStorage fallback message
```

---

## Project Files Structure

```
project/
├── src/
│   ├── App.tsx                    # Main app with routing & simulation
│   ├── components/
│   │   ├── Navbar.tsx             # Navigation bar
│   │   ├── MachineCard.tsx        # Machine card component
│   │   └── MachineModal.tsx        # Machine detail modal
│   ├── pages/
│   │   ├── FactoryFloor.tsx       # Factory visualization
│   │   ├── Dashboard.tsx          # Analytics dashboard
│   │   ├── SqlLab.tsx             # SQL query interface
│   │   └── NoSqlLab.tsx           # MongoDB operations
│   ├── lib/
│   │   ├── supabase.ts            # Supabase client
│   │   ├── mongodb.ts             # MongoDB API (via Edge Function)
│   │   └── simulation.ts          # Random value generators
│   └── types.ts                   # TypeScript interfaces
├── supabase/
│   ├── migrations/
│   │   └── 20260525121504_smart_factory_schema.sql
│   └── functions/
│       └── mongodb/
│           └── index.ts           # Edge Function for MongoDB
└── README.md                      # This file
```

---

## DBMS Concepts Demonstrated

| Concept | Where to See It |
|---------|-----------------|
| CREATE TABLE | SQL Lab → Expand Schema Reference |
| INSERT | Simulation inserting into sensor_logs |
| UPDATE | Machine Modal → Change operator/status |
| DELETE | NoSQL Lab → Delete Old Logs |
| SELECT | All pages query data |
| JOIN | SQL Lab → "Machines with Operators" |
| GROUP BY | SQL Lab → "Sensors per Machine" |
| ORDER BY | SQL Lab → All queries sorted |
| Aggregate (AVG, MAX, COUNT) | Dashboard & SQL Lab |
| Foreign Keys | Schema reference, all relational tables |
| Document Model | NoSQL Lab, MongoDB sensor_logs |
| Aggregation Pipeline | Dashboard machine stats |
| CRUD Operations | Factory Floor modal, SQL/NoSQL labs |

---

## Quick Start Commands

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

---

## Current Working State

| Feature | Status | How to Use |
|---------|--------|------------|
| **PostgreSQL Database** | WORKING | All SQL operations work via Supabase SDK |
| **Factory Floor** | WORKING | View/update machines and operators |
| **SQL Lab** | WORKING | Run 9 preset queries |
| **Dashboard** | WORKING | Charts, alerts, aggregations |
| **NoSQL Lab** | WORKING | Uses localStorage fallback |
| **Simulation** | WORKING | Updates every 5 seconds |

**MongoDB Note:** Sensor logs are currently saved to localStorage. The NoSQL Lab demonstrates MongoDB concepts using this fallback. When you want real MongoDB Atlas integration, just ask: **"Configure MongoDB with connection string: mongodb+srv://..."**

---

## Presentation Tips

1. **Start at Factory Floor** — show the live industrial visualization
2. **Click a machine** — demonstrate CRUD by changing operator
3. **Go to Dashboard** — show charts and analytics
4. **SQL Lab** — run JOIN query, explain relational model
5. **NoSQL Lab** — run aggregation, compare with SQL approach
6. **Discuss architecture** — two-database design pattern
