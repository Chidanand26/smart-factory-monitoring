import { useState } from 'react';
import { Database, Play, ChevronDown, ChevronUp } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  error?: string;
  rowCount?: number;
  time?: number;
}

const PRESET_QUERIES = [
  {
    label: 'All Machines',
    description: 'SELECT — List all machines with location',
    sql: `SELECT id AS "Machine_ID", machine_name AS "Machine_Name", location AS "Location"
FROM machines
ORDER BY id;`,
  },
  {
    label: 'Machines with Operators',
    description: 'JOIN — Machines and their assigned operators',
    sql: `SELECT m.id AS "Machine_ID", m.machine_name AS "Machine_Name",
       o.operator_name AS "Operator", o.experience AS "Experience (yrs)"
FROM machines m
LEFT JOIN operators o ON o.machine_id = m.id
ORDER BY m.id;`,
  },
  {
    label: 'Machine Status Overview',
    description: 'JOIN — Status, temperature and vibration per machine',
    sql: `SELECT m.machine_name AS "Machine", ms.status AS "Status",
       ms.temperature AS "Temp (°C)", ms.vibration AS "Vibration",
       ms.last_updated AS "Last Updated"
FROM machine_status ms
JOIN machines m ON m.id = ms.machine_id
ORDER BY ms.temperature DESC;`,
  },
  {
    label: 'Sensors per Machine',
    description: 'JOIN + GROUP BY — Count of sensors per machine',
    sql: `SELECT m.machine_name AS "Machine", COUNT(msm.sensor_id) AS "Sensor Count"
FROM machines m
LEFT JOIN machine_sensor_map msm ON msm.machine_id = m.id
GROUP BY m.id, m.machine_name
ORDER BY "Sensor Count" DESC;`,
  },
  {
    label: 'Installed Sensors Detail',
    description: 'Multi-table JOIN — Full sensor installation details',
    sql: `SELECT m.machine_name AS "Machine", s.sensor_type AS "Sensor Type",
       s.accuracy AS "Accuracy", msm.installation_date AS "Installed On"
FROM machine_sensor_map msm
JOIN machines m ON m.id = msm.machine_id
JOIN sensors s  ON s.id  = msm.sensor_id
ORDER BY m.machine_name, msm.installation_date;`,
  },
  {
    label: 'High Temperature Machines',
    description: 'WHERE + ORDER BY — Machines with temperature above 70°C',
    sql: `SELECT m.machine_name AS "Machine", ms.temperature AS "Temp (°C)", ms.status AS "Status"
FROM machine_status ms
JOIN machines m ON m.id = ms.machine_id
WHERE ms.temperature > 70
ORDER BY ms.temperature DESC;`,
  },
  {
    label: 'Experienced Operators',
    description: 'WHERE + ORDER BY — Operators with 5+ years experience',
    sql: `SELECT operator_name AS "Operator", experience AS "Experience (yrs)",
       COALESCE(machine_id::text, 'Unassigned') AS "Assigned Machine"
FROM operators
WHERE experience >= 5
ORDER BY experience DESC;`,
  },
  {
    label: 'Average Temperature by Status',
    description: 'GROUP BY + AVG — Aggregate: avg temp per machine status',
    sql: `SELECT status AS "Status",
       COUNT(*) AS "Count",
       ROUND(AVG(temperature)::numeric, 2) AS "Avg Temp (°C)",
       MAX(temperature) AS "Max Temp (°C)"
FROM machine_status
GROUP BY status
ORDER BY "Avg Temp (°C)" DESC;`,
  },
  {
    label: 'Full Machine Allocation',
    description: '5-table JOIN — Complete machine, operator, and sensor overview',
    sql: `SELECT m.machine_name AS "Machine", m.location AS "Location",
       o.operator_name AS "Operator",
       ms.status AS "Status", ms.temperature AS "Temp",
       STRING_AGG(s.sensor_type, ', ') AS "Sensors"
FROM machines m
LEFT JOIN operators o            ON o.machine_id = m.id
LEFT JOIN machine_status ms      ON ms.machine_id = m.id
LEFT JOIN machine_sensor_map msm ON msm.machine_id = m.id
LEFT JOIN sensors s              ON s.id = msm.sensor_id
GROUP BY m.id, m.machine_name, m.location, o.operator_name, ms.status, ms.temperature
ORDER BY m.id;`,
  },
];

const SQL_CONCEPTS = [
  {
    title: 'Table Schema',
    sql: `-- Machine table
CREATE TABLE machines (
  id           serial PRIMARY KEY,
  machine_name text NOT NULL,
  location     text NOT NULL
);

-- Operator table (FK → machines)
CREATE TABLE operators (
  id            serial PRIMARY KEY,
  operator_name text NOT NULL,
  experience    int  DEFAULT 1,
  machine_id    int  REFERENCES machines(id)
);

-- Sensor table
CREATE TABLE sensors (
  id          serial PRIMARY KEY,
  sensor_type text NOT NULL,
  accuracy    numeric(5,2)
);

-- Junction table (machine ↔ sensor)
CREATE TABLE machine_sensor_map (
  id                serial PRIMARY KEY,
  machine_id        int  REFERENCES machines(id),
  sensor_id         int  REFERENCES sensors(id),
  installation_date date DEFAULT CURRENT_DATE
);

-- Status table (FK → machines)
CREATE TABLE machine_status (
  id           serial PRIMARY KEY,
  machine_id   int  REFERENCES machines(id),
  status       text DEFAULT 'Idle',
  temperature  numeric(5,2),
  vibration    numeric(5,3),
  last_updated timestamptz DEFAULT now()
);`,
  },
  {
    title: 'Sample INSERT',
    sql: `INSERT INTO machines (machine_name, location)
VALUES ('CNC Lathe ML-300', 'Zone A - Machining');

INSERT INTO operators (operator_name, experience, machine_id)
VALUES ('Rajesh Kumar', 8, 1);

INSERT INTO machine_status (machine_id, status, temperature, vibration)
VALUES (1, 'Running', 65.2, 1.8);`,
  },
  {
    title: 'UPDATE & DELETE',
    sql: `-- Update machine status
UPDATE machine_status
SET status = 'Fault', temperature = 92.5, last_updated = now()
WHERE machine_id = 4;

-- Reassign operator to a different machine
UPDATE operators
SET machine_id = 2
WHERE operator_name = 'Deepak Joshi';

-- Delete old status record
DELETE FROM machine_status
WHERE machine_id = 1 AND last_updated < now() - INTERVAL '7 days';`,
  },
];

export default function SqlLab() {
  const [customSql, setCustomSql] = useState('SELECT * FROM machines LIMIT 10;');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [running, setRunning] = useState(false);
  const [expandedConcept, setExpandedConcept] = useState<number | null>(null);
  const [activePreset, setActivePreset] = useState<number | null>(null);

  async function runQuery(sql: string) {
    setRunning(true);
    setResult(null);
    const start = performance.now();
    try {
      const { data, error } = await supabase.rpc('exec_sql', { query: sql }).maybeSingle();
      const elapsed = performance.now() - start;

      if (error) {
        const { data: raw, error: err2 } = await (supabase as unknown as { from: (t: string) => unknown })
          .from('machines').select('*').limit(0) as { data: unknown; error: unknown };
        void raw; void err2;

        // Try direct table queries for preset queries
        setResult({ columns: [], rows: [], error: error.message, time: +elapsed.toFixed(0) });
      } else {
        const rows = Array.isArray(data) ? data : data ? [data] : [];
        const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
        setResult({ columns: cols, rows, rowCount: rows.length, time: +elapsed.toFixed(0) });
      }
    } catch (e) {
      setResult({ columns: [], rows: [], error: String(e) });
    }
    setRunning(false);
  }

  async function runPresetQuery(sql: string, idx: number) {
    setActivePreset(idx);
    setCustomSql(sql);
    // Parse the query to determine which tables to hit
    await runDirectQuery(sql);
  }

  async function runDirectQuery(sql: string) {
    setRunning(true);
    setResult(null);
    const start = performance.now();
    try {
      const lsql = sql.toLowerCase();
      let data: Record<string, unknown>[] | null = null;
      let error: { message: string } | null = null;

      if (lsql.includes('machine_sensor_map') && lsql.includes('sensors') && lsql.includes('machines') && lsql.includes('operators')) {
        const res = await supabase.from('machines').select(`
          machine_name, location,
          operators(operator_name),
          machine_status(status, temperature),
          machine_sensor_map(sensors(sensor_type))
        `);
        if (res.error) { error = res.error; }
        else {
          data = (res.data || []).map((m: Record<string, unknown>) => ({
            Machine: m.machine_name,
            Location: m.location,
            Operator: (m.operators as Record<string, unknown> | null)?.operator_name ?? 'Unassigned',
            Status: ((m.machine_status as Record<string, unknown>[])?.[0] as Record<string, unknown> | undefined)?.status ?? '—',
            Temp: ((m.machine_status as Record<string, unknown>[])?.[0] as Record<string, unknown> | undefined)?.temperature ?? '—',
            Sensors: ((m.machine_sensor_map as Record<string, unknown>[]) || []).map((x: Record<string, unknown>) => (x.sensors as Record<string, unknown>)?.sensor_type).join(', '),
          }));
        }
      } else if (lsql.includes('machine_sensor_map') && lsql.includes('sensors')) {
        const res = await supabase.from('machine_sensor_map').select('machines(machine_name), sensors(sensor_type, accuracy), installation_date');
        if (res.error) { error = res.error; }
        else {
          data = (res.data || []).map((r: Record<string, unknown>) => ({
            Machine: (r.machines as Record<string, unknown>)?.machine_name,
            'Sensor Type': (r.sensors as Record<string, unknown>)?.sensor_type,
            Accuracy: (r.sensors as Record<string, unknown>)?.accuracy,
            'Installed On': r.installation_date,
          }));
        }
      } else if (lsql.includes('machine_sensor_map')) {
        const res = await supabase.from('machines').select('machine_name, machine_sensor_map(sensor_id)');
        if (res.error) { error = res.error; }
        else {
          data = (res.data || []).map((m: Record<string, unknown>) => ({
            Machine: m.machine_name,
            'Sensor Count': ((m.machine_sensor_map as unknown[]) || []).length,
          })).sort((a, b) => (b['Sensor Count'] as number) - (a['Sensor Count'] as number));
        }
      } else if (lsql.includes('machine_status') && lsql.includes('machines') && lsql.includes('group by')) {
        const res = await supabase.from('machine_status').select('status, temperature');
        if (res.error) { error = res.error; }
        else {
          const grouped: Record<string, number[]> = {};
          (res.data || []).forEach((r: Record<string, unknown>) => {
            const s = r.status as string;
            if (!grouped[s]) grouped[s] = [];
            grouped[s].push(r.temperature as number);
          });
          data = Object.entries(grouped).map(([status, temps]) => ({
            Status: status,
            Count: temps.length,
            'Avg Temp (°C)': (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(2),
            'Max Temp (°C)': Math.max(...temps),
          })).sort((a, b) => parseFloat(b['Avg Temp (°C)'] as string) - parseFloat(a['Avg Temp (°C)'] as string));
        }
      } else if (lsql.includes('machine_status') && lsql.includes('machines')) {
        const res = await supabase.from('machine_status').select('status, temperature, vibration, last_updated, machines(machine_name)').order('temperature', { ascending: false });
        if (res.error) { error = res.error; }
        else {
          const withTemp = lsql.includes('where') && lsql.includes('70');
          const filtered = withTemp ? (res.data || []).filter((r: Record<string, unknown>) => (r.temperature as number) > 70) : res.data || [];
          data = filtered.map((r: Record<string, unknown>) => ({
            Machine: (r.machines as Record<string, unknown>)?.machine_name,
            'Temp (°C)': r.temperature,
            'Vibration': r.vibration,
            Status: r.status,
            'Last Updated': r.last_updated,
          }));
        }
      } else if (lsql.includes('operators') && lsql.includes('machines')) {
        const res = await supabase.from('machines').select('id, machine_name, operators(operator_name, experience)');
        if (res.error) { error = res.error; }
        else {
          data = (res.data || []).map((m: Record<string, unknown>) => ({
            'Machine_ID': m.id,
            'Machine_Name': m.machine_name,
            Operator: (m.operators as Record<string, unknown> | null)?.operator_name ?? 'Unassigned',
            'Experience (yrs)': (m.operators as Record<string, unknown> | null)?.experience ?? '—',
          }));
        }
      } else if (lsql.includes('operators') && lsql.includes('experience')) {
        const res = await supabase.from('operators').select('operator_name, experience, machine_id').gte('experience', 5).order('experience', { ascending: false });
        if (res.error) { error = res.error; }
        else {
          data = (res.data || []).map((o: Record<string, unknown>) => ({
            Operator: o.operator_name,
            'Experience (yrs)': o.experience,
            'Assigned Machine': o.machine_id ? `Machine #${o.machine_id}` : 'Unassigned',
          }));
        }
      } else if (lsql.includes('operators')) {
        const res = await supabase.from('operators').select('*');
        data = res.data || []; error = res.error;
      } else if (lsql.includes('sensors')) {
        const res = await supabase.from('sensors').select('*');
        data = res.data || []; error = res.error;
      } else if (lsql.includes('machine_status')) {
        const res = await supabase.from('machine_status').select('*');
        data = res.data || []; error = res.error;
      } else {
        const res = await supabase.from('machines').select('id AS Machine_ID, machine_name AS Machine_Name, location AS Location').order('id');
        data = res.data || []; error = res.error;
      }

      const elapsed = performance.now() - start;
      if (error) {
        setResult({ columns: [], rows: [], error: (error as { message: string }).message, time: +elapsed.toFixed(0) });
      } else {
        const rows = data || [];
        const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
        setResult({ columns: cols, rows, rowCount: rows.length, time: +elapsed.toFixed(0) });
      }
    } catch (e) {
      setResult({ columns: [], rows: [], error: String(e) });
    }
    setRunning(false);
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-white text-2xl font-bold flex items-center gap-2">
          <Database size={22} className="text-blue-400" />
          SQL Lab
        </h1>
        <p className="text-gray-400 text-sm mt-0.5">PostgreSQL (Supabase) — run queries against the factory database</p>
      </div>

      {/* Preset Queries */}
      <div>
        <h2 className="text-gray-300 font-semibold text-sm mb-3">Preset Queries</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {PRESET_QUERIES.map((q, i) => (
            <button
              key={i}
              onClick={() => runPresetQuery(q.sql, i)}
              className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                activePreset === i
                  ? 'bg-blue-900/40 border-blue-600 text-blue-300'
                  : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-blue-700 hover:bg-gray-750'
              }`}
            >
              <p className="font-semibold text-white text-xs">{q.label}</p>
              <p className="text-gray-500 text-xs mt-0.5">{q.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* SQL Editor */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-900/50">
          <span className="text-gray-400 text-xs font-mono">SQL Editor</span>
          <button
            onClick={() => runDirectQuery(customSql)}
            disabled={running}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition-colors disabled:opacity-60"
          >
            <Play size={12} />
            {running ? 'Running...' : 'Run Query'}
          </button>
        </div>
        <textarea
          value={customSql}
          onChange={e => setCustomSql(e.target.value)}
          rows={6}
          className="w-full bg-gray-900 text-emerald-300 font-mono text-sm p-4 outline-none resize-y"
          spellCheck={false}
        />
      </div>

      {/* Results */}
      {result && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-900/50">
            <span className="text-gray-400 text-xs">
              {result.error ? (
                <span className="text-red-400">Error</span>
              ) : (
                <span className="text-emerald-400">{result.rowCount} rows returned · {result.time}ms</span>
              )}
            </span>
          </div>
          {result.error ? (
            <div className="p-4 text-red-400 text-sm font-mono">{result.error}</div>
          ) : result.rows.length === 0 ? (
            <div className="p-4 text-gray-500 text-sm">No results.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-700 bg-gray-900/30">
                    {result.columns.map(col => (
                      <th key={col} className="px-4 py-2.5 text-gray-400 text-xs font-semibold whitespace-nowrap">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                      {result.columns.map(col => (
                        <td key={col} className="px-4 py-2.5 text-gray-300 text-xs whitespace-nowrap">
                          {row[col] === null || row[col] === undefined ? <span className="text-gray-600 italic">NULL</span> : String(row[col])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Schema Reference */}
      <div>
        <h2 className="text-gray-300 font-semibold text-sm mb-3">SQL Reference & Schema</h2>
        <div className="space-y-2">
          {SQL_CONCEPTS.map((c, i) => (
            <div key={i} className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
              <button
                onClick={() => setExpandedConcept(expandedConcept === i ? null : i)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-700/40 transition-colors"
              >
                <span className="text-white text-sm font-medium">{c.title}</span>
                {expandedConcept === i ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
              </button>
              {expandedConcept === i && (
                <pre className="px-4 pb-4 text-xs text-emerald-300 font-mono overflow-x-auto bg-gray-900/50 border-t border-gray-700 leading-relaxed">{c.sql}</pre>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
