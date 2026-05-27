import { useState, useEffect, useCallback } from 'react';
import { Server, Play, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { mongoDB } from '../lib/mongodb';
import type { SensorLog, MachineStatus } from '../types';

interface QueryResult {
  data: unknown;
  count?: number;
  time?: number;
  error?: string;
}

const QUERIES = [
  {
    label: 'Find All Logs',
    description: 'db.sensor_logs.find({}).limit(20)',
    op: 'find_all',
    mongo: `db.sensor_logs.find({})
  .sort({ timestamp: -1 })
  .limit(20)`,
  },
  {
    label: 'Abnormal Readings',
    description: 'find({ $or: [temp > 80, vib > 4.0] })',
    op: 'abnormal',
    mongo: `db.sensor_logs.find({
  $or: [
    { temperature: { $gt: 80 } },
    { vibration:   { $gt: 4.0 } }
  ]
})`,
  },
  {
    label: 'Fault Status Logs',
    description: 'find({ status: "Fault" })',
    op: 'fault_logs',
    mongo: `db.sensor_logs.find({
  status: "Fault"
}).sort({ timestamp: -1 })`,
  },
  {
    label: 'Machine Aggregation',
    description: 'aggregate — avg temp, max vib, fault count per machine',
    op: 'aggregate',
    mongo: `db.sensor_logs.aggregate([
  {
    $group: {
      _id: "$machineId",
      machineName: { $first: "$machineName" },
      avgTemperature: { $avg: "$temperature" },
      maxVibration:   { $max: "$vibration" },
      totalLogs:      { $sum: 1 },
      faultCount: {
        $sum: {
          $cond: [{ $eq: ["$status","Fault"] }, 1, 0]
        }
      }
    }
  },
  { $sort: { avgTemperature: -1 } }
])`,
  },
  {
    label: 'Status Count Summary',
    description: 'aggregate — count by status',
    op: 'status_count',
    mongo: `db.sensor_logs.aggregate([
  {
    $group: {
      _id: "$status",
      count: { $sum: 1 }
    }
  },
  { $sort: { count: -1 } }
])`,
  },
];

const MONGO_CONCEPTS = [
  {
    title: 'Collection Schema (Document Model)',
    code: `// sensor_logs collection — example document
{
  "_id": ObjectId("..."),
  "machineId": 1,
  "machineName": "CNC Lathe ML-300",
  "temperature": 72.4,
  "vibration": 2.31,
  "pressure": 3.14,
  "status": "Running",
  "timestamp": "2026-05-25T10:00:00.000Z"
}`,
  },
  {
    title: 'Insert Document',
    code: `// Insert a single sensor log
db.sensor_logs.insertOne({
  machineId: 1,
  machineName: "CNC Lathe ML-300",
  temperature: 72.4,
  vibration: 2.31,
  pressure: 3.14,
  status: "Running",
  timestamp: new Date()
});

// Insert many logs at once
db.sensor_logs.insertMany([
  { machineId: 2, temperature: 68, status: "Running", ... },
  { machineId: 3, temperature: 42, status: "Idle",    ... }
]);`,
  },
  {
    title: 'Update & Delete',
    code: `// Update machine status in logs
db.sensor_logs.updateMany(
  { machineId: 4 },
  { $set: { status: "Fault" } }
);

// Delete logs older than 7 days
db.sensor_logs.deleteMany({
  timestamp: {
    $lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
  }
});`,
  },
  {
    title: 'Aggregation Pipeline',
    code: `// Average temperature and max vibration by machine
db.sensor_logs.aggregate([
  {
    $group: {
      _id: "$machineId",
      avgTemperature: { $avg: "$temperature" },
      maxVibration:   { $max: "$vibration" },
      faultCount: {
        $sum: { $cond: [{ $eq: ["$status","Fault"]}, 1, 0] }
      }
    }
  },
  { $sort: { avgTemperature: -1 } },
  { $limit: 10 }
]);`,
  },
];

export default function NoSqlLab() {
  const [result, setResult] = useState<QueryResult | null>(null);
  const [running, setRunning] = useState(false);
  const [activeOp, setActiveOp] = useState<string | null>(null);
  const [expandedConcept, setExpandedConcept] = useState<number | null>(null);
  const [deleteMsg, setDeleteMsg] = useState('');
  const [logCount, setLogCount] = useState(0);

  useEffect(() => {
    mongoDB.getCount().then(setLogCount);
  }, [result]);

  const runOp = useCallback(async (op: string) => {
    setRunning(true);
    setActiveOp(op);
    setResult(null);
    const start = performance.now();

    try {
      let data: unknown;
      if (op === 'find_all') {
        data = await mongoDB.getLogs(20);
      } else if (op === 'abnormal') {
        data = await mongoDB.getAbnormal();
      } else if (op === 'fault_logs') {
        const logs = await mongoDB.getLogs(200);
        data = logs.filter((l: SensorLog) => l.status === 'Fault');
      } else if (op === 'aggregate') {
        const agg = await mongoDB.aggregateByMachine();
        data = Object.entries(agg).map(([id, stats]) => ({
          _id: Number(id),
          avgTemperature: stats.avgTemp,
          maxVibration: stats.maxVibration,
          totalLogs: stats.count,
          faultCount: stats.faultCount,
        }));
      } else if (op === 'status_count') {
        const counts = await mongoDB.getStatusCounts();
        data = Object.entries(counts).map(([status, count]) => ({ _id: status, count }));
      }

      const elapsed = performance.now() - start;
      const arr = Array.isArray(data) ? data : [];
      setResult({ data, count: arr.length, time: +elapsed.toFixed(0) });
    } catch (e) {
      setResult({ data: null, error: String(e) });
    }

    setRunning(false);
  }, []);

  async function handleDeleteOld() {
    setRunning(true);
    try {
      const deleted = await mongoDB.deleteOldLogs(1); // 1 hour
      setDeleteMsg(`Deleted ${deleted} logs older than 1 hour.`);
      setTimeout(() => setDeleteMsg(''), 3000);
    } catch (e) {
      setDeleteMsg(`Error: ${e}`);
    }
    setRunning(false);
  }

  function renderTable(rows: SensorLog[]) {
    if (!rows.length) return <p className="text-gray-500 text-sm p-4">No documents matched.</p>;
    const keys = Object.keys(rows[0]).filter(k => k !== '_id');
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-gray-700 bg-gray-900/30">
              {keys.map(k => <th key={k} className="px-3 py-2.5 text-gray-400 font-semibold whitespace-nowrap">{k}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-gray-700/40 hover:bg-gray-700/30">
                {keys.map(k => {
                  const val = (row as Record<string, unknown>)[k];
                  let cls = 'text-gray-300';
                  if (k === 'temperature') cls = (val as number) > 80 ? 'text-red-400 font-medium' : 'text-orange-300';
                  if (k === 'vibration')   cls = (val as number) > 4.0 ? 'text-red-400 font-medium' : 'text-blue-300';
                  if (k === 'status')      cls = val === 'Running' ? 'text-emerald-400' : val === 'Idle' ? 'text-yellow-400' : 'text-red-400';
                  return (
                    <td key={k} className={`px-3 py-2 ${cls} whitespace-nowrap`}>
                      {val === null || val === undefined ? <span className="text-gray-600 italic">null</span> : String(val)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-white text-2xl font-bold flex items-center gap-2">
          <Server size={22} className="text-cyan-400" />
          NoSQL Lab
        </h1>
        <p className="text-gray-400 text-sm mt-0.5">MongoDB Atlas — sensor_logs collection</p>
        <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-cyan-300 bg-cyan-900/20 border border-cyan-800/40 px-3 py-1.5 rounded-full">
          <Server size={11} />
          {logCount} documents in sensor_logs
        </div>
      </div>

      {/* Operations */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {QUERIES.map((q, i) => (
          <button
            key={i}
            onClick={() => runOp(q.op)}
            disabled={running}
            className={`text-left px-3 py-3 rounded-xl border text-xs transition-colors disabled:opacity-50 ${
              activeOp === q.op
                ? 'bg-cyan-900/40 border-cyan-600 text-cyan-300'
                : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-cyan-700 hover:bg-gray-750'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <p className="font-semibold text-white text-xs">{q.label}</p>
              <Play size={11} className="text-gray-500" />
            </div>
            <p className="text-gray-500 font-mono text-xs leading-relaxed">{q.description}</p>
          </button>
        ))}
        <button
          onClick={handleDeleteOld}
          disabled={running}
          className="text-left px-3 py-3 rounded-xl border border-red-800/40 bg-gray-800 text-xs hover:border-red-600 hover:bg-red-900/20 transition-colors disabled:opacity-50"
        >
          <div className="flex items-center justify-between mb-1">
            <p className="font-semibold text-red-300 text-xs">Delete Old Logs</p>
            <Trash2 size={11} className="text-red-500" />
          </div>
          <p className="text-gray-500 font-mono text-xs">deleteMany(timestamp &lt; 1hr ago)</p>
          {deleteMsg && <p className="text-emerald-400 text-xs mt-1">{deleteMsg}</p>}
        </button>
      </div>

      {/* Results */}
      {running && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 text-gray-400 text-sm">Querying MongoDB...</div>
      )}
      {result && !running && (
        <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gray-900/50">
            <span className={`text-xs ${result.error ? 'text-red-400' : 'text-cyan-400'}`}>
              {result.error ? 'Error' : `${result.count} document(s) · ${result.time}ms`}
            </span>
          </div>
          {result.error ? (
            <p className="p-4 text-red-400 font-mono text-sm">{result.error}</p>
          ) : Array.isArray(result.data) && result.data.length > 0 ? (
            renderTable(result.data as SensorLog[])
          ) : (
            <p className="p-4 text-gray-500 text-sm">No documents found.</p>
          )}
        </div>
      )}

      {/* Active Query Display */}
      {activeOp && (
        <div className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-700 text-gray-400 text-xs">MongoDB Query</div>
          <pre className="p-4 text-cyan-300 font-mono text-xs overflow-x-auto leading-relaxed">
            {QUERIES.find(q => q.op === activeOp)?.mongo}
          </pre>
        </div>
      )}

      {/* Concepts */}
      <div>
        <h2 className="text-gray-300 font-semibold text-sm mb-3">MongoDB Reference</h2>
        <div className="space-y-2">
          {MONGO_CONCEPTS.map((c, i) => (
            <div key={i} className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden">
              <button
                onClick={() => setExpandedConcept(expandedConcept === i ? null : i)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-700/40 transition-colors"
              >
                <span className="text-white text-sm font-medium">{c.title}</span>
                {expandedConcept === i ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
              </button>
              {expandedConcept === i && (
                <pre className="px-4 pb-4 text-xs text-cyan-300 font-mono overflow-x-auto bg-gray-900/50 border-t border-gray-700 leading-relaxed">{c.code}</pre>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
