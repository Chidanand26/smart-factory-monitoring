import type { SensorLog, MachineStatus } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const FUNCTION_URL = (import.meta.env.VITE_MONGODB_API_URL as string) || `${SUPABASE_URL}/functions/v1/mongodb`;

async function fetchMongo(action: string, params: Record<string, string> = {}): Promise<unknown> {
  const query = new URLSearchParams(params);
  const url = `${FUNCTION_URL}?action=${action}&${query}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error((err as { error?: string }).error || 'MongoDB request failed');
  }
  return res.json();
}

async function postMongo(body: Record<string, unknown>): Promise<unknown> {
  const res = await fetch(FUNCTION_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error((err as { error?: string }).error || 'MongoDB insert failed');
  }
  return res.json();
}

async function deleteMongo(params: Record<string, string>): Promise<unknown> {
  const query = new URLSearchParams(params);
  const url = `${FUNCTION_URL}?${query}`;
  const res = await fetch(url, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json();
    throw new Error((err as { error?: string }).error || 'MongoDB delete failed');
  }
  return res.json();
}

// LocalStorage fallback when MongoDB is not configured
const STORAGE_KEY = 'sf_sensor_logs';
const MAX_LOCAL_LOGS = 500;

function loadLocalLogs(): SensorLog[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveLocalLogs(logs: SensorLog[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
}

let useFallback = false;

export const mongoDB = {
  async insertLog(log: Omit<SensorLog, '_id'>): Promise<SensorLog> {
    if (useFallback) {
      const logs = loadLocalLogs();
      const newLog: SensorLog = { ...log, _id: crypto.randomUUID() };
      logs.unshift(newLog);
      if (logs.length > MAX_LOCAL_LOGS) logs.splice(MAX_LOCAL_LOGS);
      saveLocalLogs(logs);
      return newLog;
    }
    try {
      const result = await postMongo(log);
      return { ...log, _id: (result as { insertedId?: string }).insertedId };
    } catch {
      useFallback = true;
      console.warn('MongoDB unavailable, using localStorage fallback');
      return this.insertLog(log);
    }
  },

  async getLogs(limit = 20): Promise<SensorLog[]> {
    if (useFallback) return loadLocalLogs().slice(0, limit);
    try {
      return (await fetchMongo('list', { limit: String(limit) })) as SensorLog[];
    } catch {
      useFallback = true;
      return loadLocalLogs().slice(0, limit);
    }
  },

  async getLogsByMachine(machineId: number, limit = 10): Promise<SensorLog[]> {
    if (useFallback) return loadLocalLogs().filter(l => l.machineId === machineId).slice(0, limit);
    try {
      return (await fetchMongo('by_machine', { machineId: String(machineId), limit: String(limit) })) as SensorLog[];
    } catch {
      useFallback = true;
      return loadLocalLogs().filter(l => l.machineId === machineId).slice(0, limit);
    }
  },

  async deleteOldLogs(hours: number): Promise<number> {
    if (useFallback) {
      const logs = loadLocalLogs();
      const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
      const filtered = logs.filter(l => l.timestamp > cutoff);
      saveLocalLogs(filtered);
      return logs.length - filtered.length;
    }
    try {
      const result = await deleteMongo({ hours: String(hours) });
      return (result as { deletedCount?: number }).deletedCount || 0;
    } catch {
      useFallback = true;
      return this.deleteOldLogs(hours);
    }
  },

  async getAbnormal(): Promise<SensorLog[]> {
    if (useFallback) return loadLocalLogs().filter(l => l.temperature > 80 || l.vibration > 4.0);
    try {
      return (await fetchMongo('abnormal')) as SensorLog[];
    } catch {
      useFallback = true;
      return loadLocalLogs().filter(l => l.temperature > 80 || l.vibration > 4.0);
    }
  },

  async aggregateByMachine(): Promise<Record<number, { avgTemp: number; maxVibration: number; count: number; faultCount: number }>> {
    if (useFallback) {
      const logs = loadLocalLogs();
      const agg: Record<number, { temps: number[]; vibs: number[]; faultCount: number }> = {};
      for (const log of logs) {
        if (!agg[log.machineId]) agg[log.machineId] = { temps: [], vibs: [], faultCount: 0 };
        agg[log.machineId].temps.push(log.temperature);
        agg[log.machineId].vibs.push(log.vibration);
        if (log.status === 'Fault') agg[log.machineId].faultCount++;
      }
      const result: Record<number, { avgTemp: number; maxVibration: number; count: number; faultCount: number }> = {};
      for (const [id, data] of Object.entries(agg)) {
        const avg = data.temps.reduce((a, b) => a + b, 0) / data.temps.length;
        const max = Math.max(...data.vibs);
        result[Number(id)] = { avgTemp: +avg.toFixed(1), maxVibration: max, count: data.temps.length, faultCount: data.faultCount };
      }
      return result;
    }
    try {
      const results = await fetchMongo('aggregate') as Array<{
        _id: number;
        avgTemperature: number;
        maxVibration: number;
        totalLogs: number;
        faultCount: number;
      }>;
      const mapped: Record<number, { avgTemp: number; maxVibration: number; count: number; faultCount: number }> = {};
      for (const r of results) {
        mapped[r._id] = { avgTemp: r.avgTemperature, maxVibration: r.maxVibration, count: r.totalLogs, faultCount: r.faultCount };
      }
      return mapped;
    } catch {
      useFallback = true;
      return this.aggregateByMachine();
    }
  },

  async getStatusCounts(): Promise<Record<MachineStatus, number>> {
    if (useFallback) {
      const logs = loadLocalLogs();
      const counts: Record<string, number> = { Running: 0, Idle: 0, Fault: 0 };
      for (const log of logs) counts[log.status] = (counts[log.status] || 0) + 1;
      return counts as Record<MachineStatus, number>;
    }
    try {
      const results = await fetchMongo('status_count') as Array<{ _id: string; count: number }>;
      const counts: Record<MachineStatus, number> = { Running: 0, Idle: 0, Fault: 0 };
      for (const r of results) {
        if (r._id === 'Running' || r._id === 'Idle' || r._id === 'Fault') {
          counts[r._id] = r.count;
        }
      }
      return counts;
    } catch {
      useFallback = true;
      return this.getStatusCounts();
    }
  },

  async getCount(): Promise<number> {
    if (useFallback) return loadLocalLogs().length;
    try {
      const result = await fetchMongo('count');
      return (result as { count: number }).count;
    } catch {
      useFallback = true;
      return loadLocalLogs().length;
    }
  },
};
