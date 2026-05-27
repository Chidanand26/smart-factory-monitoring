import { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Thermometer, Cpu, TrendingUp, Activity, Zap } from 'lucide-react';
import type { MachineDetail, SensorLog } from '../types';
import { mongoDB } from '../lib/mongodb';
import { getAlert } from '../lib/simulation';

interface DashboardProps {
  machines: MachineDetail[];
}

function PieChart({ running, idle, fault }: { running: number; idle: number; fault: number }) {
  const total = running + idle + fault;
  if (total === 0) return null;

  const r = 60;
  const cx = 80;
  const cy = 80;

  function slice(start: number, count: number) {
    const startAngle = (start / total) * 2 * Math.PI - Math.PI / 2;
    const endAngle   = ((start + count) / total) * 2 * Math.PI - Math.PI / 2;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const large = count / total > 0.5 ? 1 : 0;
    return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
  }

  return (
    <svg viewBox="0 0 160 160" className="w-36 h-36">
      {running > 0 && <path d={slice(0, running)}             fill="#10b981" opacity="0.85" />}
      {idle > 0    && <path d={slice(running, idle)}          fill="#eab308" opacity="0.85" />}
      {fault > 0   && <path d={slice(running + idle, fault)}  fill="#ef4444" opacity="0.85" />}
      <circle cx={cx} cy={cy} r={34} fill="#111827" />
      <text x={cx} y={cy - 5} textAnchor="middle" fill="white" fontSize="16" fontWeight="bold">{total}</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fill="#9ca3af" fontSize="9">machines</text>
    </svg>
  );
}

function MiniLineChart({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <div className="h-12 flex items-center justify-center text-gray-600 text-xs">No data yet</div>;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 200;
  const h = 48;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * (h - 6) - 3}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Dashboard({ machines }: DashboardProps) {
  const [logs, setLogs] = useState<SensorLog[]>([]);
  const [tempHistory, setTempHistory] = useState<number[]>([]);
  const tempHistoryRef = useRef<number[]>([]);

  useEffect(() => {
    mongoDB.getLogs(50).then(setLogs);
  }, [machines]);

  useEffect(() => {
    const avgTemp = machines.length
      ? machines.reduce((s, m) => s + m.status.temperature, 0) / machines.length
      : 0;
    tempHistoryRef.current = [...tempHistoryRef.current, +avgTemp.toFixed(1)].slice(-20);
    setTempHistory([...tempHistoryRef.current]);
  }, [machines]);

  const [agg, setAgg] = useState<Record<number, { avgTemp: number; maxVibration: number; count: number; faultCount: number }>>({});

  useEffect(() => {
    mongoDB.aggregateByMachine().then(setAgg);
  }, [logs]);

  const running = machines.filter(m => m.status.status === 'Running').length;
  const idle    = machines.filter(m => m.status.status === 'Idle').length;
  const fault   = machines.filter(m => m.status.status === 'Fault').length;
  const avgTemp = machines.length
    ? (machines.reduce((s, m) => s + m.status.temperature, 0) / machines.length).toFixed(1)
    : '—';
  const alerts  = machines.filter(m => getAlert(m.status.temperature, m.status.vibration));

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-white text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-400 text-sm mt-0.5">Analytics overview of factory operations</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Machines', value: machines.length, icon: <Cpu size={18} />, color: 'text-blue-400', bg: 'border-blue-800/40' },
          { label: 'Running',        value: running,          icon: <Activity size={18} />, color: 'text-emerald-400', bg: 'border-emerald-800/40' },
          { label: 'Faults',         value: fault,            icon: <AlertTriangle size={18} />, color: 'text-red-400', bg: 'border-red-800/40' },
          { label: 'Avg Temp (°C)',  value: avgTemp,          icon: <Thermometer size={18} />, color: 'text-orange-400', bg: 'border-orange-800/40' },
        ].map(kpi => (
          <div key={kpi.label} className={`bg-gray-800 border ${kpi.bg} rounded-xl p-4`}>
            <div className={`${kpi.color} mb-2`}>{kpi.icon}</div>
            <p className="text-2xl font-bold text-white">{kpi.value}</p>
            <p className="text-gray-400 text-xs mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Pie Chart */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <TrendingUp size={16} className="text-emerald-400" />
            Machine Status Distribution
          </h2>
          <div className="flex items-center gap-6">
            <PieChart running={running} idle={idle} fault={fault} />
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-emerald-500" /><span className="text-gray-300">Running</span><span className="ml-auto text-white font-bold">{running}</span></div>
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-yellow-500" /><span className="text-gray-300">Idle</span><span className="ml-auto text-white font-bold">{idle}</span></div>
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-500" /><span className="text-gray-300">Fault</span><span className="ml-auto text-white font-bold">{fault}</span></div>
            </div>
          </div>
        </div>

        {/* Temp Trend */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
          <h2 className="text-white font-semibold mb-1 flex items-center gap-2">
            <Thermometer size={16} className="text-orange-400" />
            Average Temperature Trend
          </h2>
          <p className="text-gray-500 text-xs mb-3">Last {tempHistory.length} readings</p>
          <MiniLineChart data={tempHistory} color="#f97316" />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>oldest</span>
            <span>latest: {avgTemp}°C</span>
          </div>
        </div>
      </div>

      {/* Active Alerts */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
          <AlertTriangle size={16} className="text-yellow-400" />
          Active Alerts
          {alerts.length > 0 && <span className="bg-red-600 text-white text-xs px-2 py-0.5 rounded-full">{alerts.length}</span>}
        </h2>
        {alerts.length === 0 ? (
          <p className="text-gray-500 text-sm">No active alerts — all systems nominal.</p>
        ) : (
          <div className="space-y-2">
            {alerts.map(m => {
              const a = getAlert(m.status.temperature, m.status.vibration)!;
              return (
                <div key={m.machine.id} className="flex items-center justify-between bg-red-900/30 border border-red-800/40 rounded-lg px-4 py-2.5">
                  <div className="flex items-center gap-2 text-sm">
                    <AlertTriangle size={13} className="text-red-400" />
                    <span className="text-white font-medium">{m.machine.machine_name}</span>
                    <span className="text-red-300">{a}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    <span>{m.status.temperature}°C</span>
                    <span>{m.status.vibration} m/s²</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MongoDB Aggregation Table */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <h2 className="text-white font-semibold mb-1 flex items-center gap-2">
          <Zap size={16} className="text-cyan-400" />
          NoSQL Sensor Analytics (MongoDB Aggregation)
        </h2>
        <p className="text-gray-500 text-xs mb-3">machine-wise avg temperature, max vibration, and fault count from sensor logs</p>
        {Object.keys(agg).length === 0 ? (
          <p className="text-gray-500 text-sm">No sensor logs yet — simulation will populate this shortly.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-gray-700 text-gray-400 text-xs">
                  <th className="pb-2 font-medium">Machine ID</th>
                  <th className="pb-2 font-medium">Machine Name</th>
                  <th className="pb-2 font-medium">Avg Temp</th>
                  <th className="pb-2 font-medium">Max Vib.</th>
                  <th className="pb-2 font-medium">Log Count</th>
                  <th className="pb-2 font-medium">Fault Count</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(agg).map(([id, stats]) => {
                  const m = machines.find(x => x.machine.id === Number(id));
                  return (
                    <tr key={id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                      <td className="py-2 text-gray-400">#{id}</td>
                      <td className="py-2 text-white">{m?.machine.machine_name ?? '—'}</td>
                      <td className="py-2 text-orange-300">{stats.avgTemp}°C</td>
                      <td className="py-2 text-blue-300">{stats.maxVibration}</td>
                      <td className="py-2 text-gray-300">{stats.count}</td>
                      <td className="py-2 text-red-300">{stats.faultCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Sensor Logs */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-5">
        <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
          <Activity size={16} className="text-emerald-400" />
          Recent Sensor Logs (MongoDB Collection)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-gray-700 text-gray-400">
                <th className="pb-2 font-medium">Machine</th>
                <th className="pb-2 font-medium">Temp</th>
                <th className="pb-2 font-medium">Vibration</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr><td colSpan={5} className="py-4 text-gray-500 text-center">Waiting for first simulation tick...</td></tr>
              ) : logs.slice(0, 10).map(log => (
                <tr key={log._id} className="border-b border-gray-700/40 hover:bg-gray-700/30">
                  <td className="py-1.5 text-gray-300">{log.machineName}</td>
                  <td className={`py-1.5 font-medium ${log.temperature > 80 ? 'text-red-400' : 'text-orange-300'}`}>{log.temperature}°C</td>
                  <td className={`py-1.5 ${log.vibration > 4 ? 'text-red-400' : 'text-blue-300'}`}>{log.vibration}</td>
                  <td className="py-1.5">
                    <span className={`px-1.5 py-0.5 rounded text-xs ${log.status === 'Running' ? 'bg-emerald-900/50 text-emerald-400' : log.status === 'Idle' ? 'bg-yellow-900/50 text-yellow-400' : 'bg-red-900/50 text-red-400'}`}>
                      {log.status}
                    </span>
                  </td>
                  <td className="py-1.5 text-gray-500">{new Date(log.timestamp).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
