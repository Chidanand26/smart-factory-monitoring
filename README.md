# Smart Factory Machine & Sensor Monitoring System

> **Automation & Robotics / Industry 4.0 — DBMS Project**

A full-stack industrial monitoring application that simulates a 6-machine factory floor and persists live sensor data across **both a relational (SQL) and a document (NoSQL) database**, with interactive query labs and an analytics dashboard.

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Overview

This project demonstrates a polyglot-persistence architecture for an Industry 4.0 use case: monitoring industrial machines and their sensors. Structured master data (machines, operators, sensors, mappings, status) lives in **PostgreSQL (Supabase)**, while high-volume time-series sensor readings stream into **MongoDB (Atlas)**. A React frontend visualizes the factory floor in real time and exposes hands-on **SQL** and **NoSQL** query labs that showcase core DBMS concepts side by side.

> Built as a DBMS course project to contrast relational and document data models on the same real-world problem.

---

## Features

- **6-machine factory floor simulation** — responsive grid of machine cards (CNC lathe, robotic arm, conveyor, welding robot, hydraulic press, packaging unit) with color-coded status, live temperature/vibration, assigned operator, and installed sensors.
- **Real-time sensor monitoring** — a simulation engine generates realistic readings every 5 seconds and writes them to both databases.
- **Analytics dashboard** — KPI cards, an SVG status pie chart, a temperature-trend line chart, active alerts, and a MongoDB aggregation table.
- **SQL Lab** — preset and custom SQL queries (SELECT, JOIN/LEFT JOIN, GROUP BY, ORDER BY, WHERE, aggregates) run against PostgreSQL with row count and timing.
- **NoSQL Lab** — MongoDB operations (`find`, filtered `$or` queries, `aggregate` pipelines, `deleteMany`) with document count and response time.
- **CRUD across SQL + NoSQL** — update machine status and operator assignments in PostgreSQL; insert/query/delete sensor logs in MongoDB.
- **Graceful localStorage fallback** — if MongoDB is not configured, the NoSQL features fall back to browser `localStorage` so the app remains demoable offline.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, lucide-react |
| Relational DB | PostgreSQL via Supabase (`@supabase/supabase-js`) |
| Document DB | MongoDB (Atlas), `mongodb` Node driver |
| MongoDB API | Express server (`server/index.js`) — alternative: Supabase Edge Function (`supabase/functions/mongodb`) |
| Tooling | ESLint, PostCSS, Autoprefixer, concurrently |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React + Vite + TS)                  │
│  ┌──────────────┐  ┌───────────────┐  ┌────────────────────────┐ │
│  │ Factory Floor│  │   Dashboard   │  │  SQL Lab │ NoSQL Lab   │ │
│  │ (6 Machines) │  │ (Charts/Stats)│  │   (Query Interface)    │ │
│  └──────┬───────┘  └───────┬───────┘  └───────────┬────────────┘ │
└─────────┼──────────────────┼──────────────────────┼──────────────┘
          │ Supabase SDK     │                       │ fetch (REST)
          ▼                  ▼                       ▼
┌─────────────────────────┐            ┌────────────────────────────┐
│  PostgreSQL (Supabase)  │            │   MongoDB API               │
│                         │            │  Express server/index.js    │
│ • machines              │            │  ── or ──                   │
│ • operators             │            │  Supabase Edge Function     │
│ • sensors               │            │                             │
│ • machine_sensor_map    │            │  POST   → insertOne()       │
│ • machine_status        │            │  GET    → find()/aggregate()│
└─────────────────────────┘            │  DELETE → deleteMany()      │
                                       └───────────────┬─────────────┘
                                                       ▼
                                       ┌─────────────────────────────┐
                                       │   MongoDB Atlas (NoSQL)      │
                                       │   db: smart_factory          │
                                       │   collection: sensor_logs    │
                                       │   (time-series readings)     │
                                       └─────────────────────────────┘
```

The frontend reads/writes relational data directly through the Supabase SDK, and reaches MongoDB through an HTTP API. Two interchangeable API implementations are included: a local **Express server** (`server/index.js`) and a **Supabase Edge Function** (`supabase/functions/mongodb/index.ts`). The frontend's MongoDB client (`src/lib/mongodb.ts`) targets `VITE_MONGODB_API_URL`, defaulting to the Edge Function URL.

---

## Database Design

### Relational schema — PostgreSQL (`supabase/migrations/20260525121504_smart_factory_schema.sql`)

| Table | Key columns | Notes |
|-------|-------------|-------|
| `machines` | `id` PK, `machine_name`, `location`, `created_at` | Machine registry |
| `operators` | `id` PK, `operator_name`, `experience` (int), `machine_id` FK→machines (ON DELETE SET NULL) | One operator per machine |
| `sensors` | `id` PK, `sensor_type`, `accuracy` numeric(5,2) | Sensor catalog |
| `machine_sensor_map` | `id` PK, `machine_id` FK→machines, `sensor_id` FK→sensors, `installation_date` | Many-to-many junction (ON DELETE CASCADE) |
| `machine_status` | `id` PK, `machine_id` FK→machines, `status`, `temperature` numeric(5,2), `vibration` numeric(5,3), `last_updated` | Latest status per machine |

Row Level Security is enabled on all tables, with policies granting full CRUD to the `anon` role (intentional for this no-auth demo). The migration seeds 6 machines, 8 operators, 5 sensors, 13 machine-sensor mappings, and 6 status rows.

**Relationships:** `operators.machine_id → machines.id`, `machine_sensor_map.machine_id → machines.id`, `machine_sensor_map.sensor_id → sensors.id`, `machine_status.machine_id → machines.id`.

### Document model — MongoDB (`smart_factory.sensor_logs`)

```json
{
  "_id": "ObjectId(...)",
  "machineId": 1,
  "machineName": "CNC Lathe ML-300",
  "temperature": 72.4,
  "vibration": 2.31,
  "pressure": 3.14,
  "status": "Running",
  "timestamp": "2026-05-26T10:00:00.000Z"
}
```

Time-series sensor readings, inserted by the simulation loop. Queried with `find` (recent / by machine / abnormal via `$or`), aggregated with `$group` (per-machine avg temp, max vibration, fault count; and status counts), and pruned with `deleteMany` on a timestamp cutoff.

---

## Project Structure

```
.
├── src/
│   ├── App.tsx                 # Routing + simulation loop
│   ├── main.tsx
│   ├── types.ts                # Shared TypeScript interfaces
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── MachineCard.tsx
│   │   └── MachineModal.tsx
│   ├── pages/
│   │   ├── FactoryFloor.tsx
│   │   ├── Dashboard.tsx
│   │   ├── SqlLab.tsx
│   │   └── NoSqlLab.tsx
│   └── lib/
│       ├── supabase.ts         # Supabase (PostgreSQL) client
│       ├── mongodb.ts          # MongoDB HTTP client + localStorage fallback
│       └── simulation.ts       # Random sensor value generators
├── server/
│   └── index.js                # Express MongoDB API (local)
├── supabase/
│   ├── migrations/
│   │   └── 20260525121504_smart_factory_schema.sql
│   └── functions/
│       └── mongodb/index.ts    # Supabase Edge Function (MongoDB API)
├── docs/
│   └── screenshots/
│       └── factory-dashboard.png
├── index.html
├── package.json
└── vite.config.ts
```

---

## Installation

### Prerequisites
- Node.js 18+ and npm
- A Supabase project (for PostgreSQL)
- A MongoDB Atlas cluster (optional — the app falls back to `localStorage` without it)

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# then edit .env with your own values
```

> **Note:** Supabase credentials are **not hardcoded** — `src/lib/supabase.ts` reads them from the environment and throws a clear error if `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing. Set them in `.env` before running.

Environment variables (see `.env.example`):

| Variable | Used by | Description |
|----------|---------|-------------|
| `VITE_SUPABASE_URL` | frontend | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | frontend | Supabase anon key |
| `VITE_MONGODB_API_URL` | frontend | MongoDB API endpoint (e.g. `http://localhost:3001`) |
| `MONGODB_URI` | server | MongoDB Atlas connection string |
| `PORT` | server | Express server port (default 3001) |

```bash
# 3. Set up the database (apply the migration to your Supabase project)
#    via the Supabase SQL editor or CLI, run:
#    supabase/migrations/20260525121504_smart_factory_schema.sql

# 4. Run the frontend and MongoDB API server together
npm run dev:all

# ── or run them separately ──
npm run dev       # Vite frontend (http://localhost:5173)
npm run server    # Express MongoDB API (http://localhost:3001)
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`.

---

## Usage

1. **Factory Floor** — view the 6 live machine cards. Click a machine to open its modal, then change its status or reassign an operator and save (writes to PostgreSQL).
2. **Dashboard** — review KPIs, the status pie chart, the temperature-trend line, active alerts, and the MongoDB aggregation table.
3. **SQL Lab** — click a preset query or write your own SQL, then run it against PostgreSQL and inspect the result table.
4. **NoSQL Lab** — execute MongoDB `find`/`aggregate` operations, view document counts, and delete old logs.

The simulation updates every 5 seconds, writing status to PostgreSQL and inserting sensor logs into MongoDB (or `localStorage` when MongoDB is unavailable).

---

## Screenshots

![Factory dashboard](docs/screenshots/factory-dashboard.png)

---

## Future Improvements

- Ingest real sensor data via **MQTT** or **OPC-UA** instead of the simulation loop.
- Connect to an actual **PLC** for live machine telemetry.
- Authentication and per-role access (tighten the current open RLS policies).
- Historical analytics and configurable alerting thresholds.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Author

**Chidanand S Karennavar**
GitHub: [@Chidanand26](https://github.com/Chidanand26)

---

## Contributing

Contributions are welcome. Please open an issue to discuss a change, or fork the repository and submit a pull request.
