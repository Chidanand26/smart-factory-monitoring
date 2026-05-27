import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './lib/supabase';
import { mongoDB } from './lib/mongodb';
import { randomTemperature, randomVibration, randomPressure } from './lib/simulation';
import type { MachineDetail, Operator } from './types';
import Navbar from './components/Navbar';
import FactoryFloor from './pages/FactoryFloor';
import Dashboard from './pages/Dashboard';
import SqlLab from './pages/SqlLab';
import NoSqlLab from './pages/NoSqlLab';

type Page = 'factory' | 'dashboard' | 'sql-lab' | 'nosql-lab';

export default function App() {
  const [page, setPage] = useState<Page>('factory');
  const [machines, setMachines] = useState<MachineDetail[]>([]);
  const [allOperators, setAllOperators] = useState<Operator[]>([]);
  const [loading, setLoading] = useState(true);
  const simulationRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    const [{ data: machineRows }, { data: statusRows }, { data: operatorRows }, { data: sensorMapRows }] = await Promise.all([
      supabase.from('machines').select('*').order('id'),
      supabase.from('machine_status').select('*'),
      supabase.from('operators').select('*'),
      supabase.from('machine_sensor_map').select('*, sensors(*)'),
    ]);

    setAllOperators(operatorRows ?? []);

    const details: MachineDetail[] = (machineRows ?? []).map(m => {
      const status = (statusRows ?? []).find(s => s.machine_id === m.id) ?? {
        id: 0, machine_id: m.id, status: 'Idle' as const,
        temperature: 25, vibration: 0, last_updated: new Date().toISOString(),
      };
      const operator = (operatorRows ?? []).find(o => o.machine_id === m.id) ?? null;
      const sensors  = (sensorMapRows ?? [])
        .filter(sm => sm.machine_id === m.id)
        .map(sm => sm.sensors)
        .filter(Boolean) as MachineDetail['sensors'];

      return { machine: m, status, operator, sensors };
    });

    setMachines(details);
    setLoading(false);
  }, []);

  const simulationTick = useCallback(async () => {
    const { data: statuses } = await supabase.from('machine_status').select('*, machines(machine_name)');
    if (!statuses || statuses.length === 0) return;

    await Promise.all(
      statuses.map(async (s) => {
        const temp = randomTemperature(s.status);
        const vib  = randomVibration(s.status);
        await supabase.from('machine_status').update({
          temperature: temp,
          vibration: vib,
          last_updated: new Date().toISOString(),
        }).eq('id', s.id);

        void mongoDB.insertLog({
          machineId:   s.machine_id,
          machineName: (s.machines as { machine_name: string } | null)?.machine_name ?? `Machine #${s.machine_id}`,
          temperature: temp,
          vibration:   vib,
          pressure:    randomPressure(),
          status:      s.status,
          timestamp:   new Date().toISOString(),
        });
      })
    );

    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    simulationRef.current = setInterval(simulationTick, 5000);
    return () => { if (simulationRef.current) clearInterval(simulationRef.current); };
  }, [simulationTick]);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <Navbar currentPage={page} onNavigate={setPage} />
      <main>
        {page === 'factory'   && <FactoryFloor machines={machines} allOperators={allOperators} loading={loading} onRefresh={fetchData} />}
        {page === 'dashboard' && <Dashboard machines={machines} />}
        {page === 'sql-lab'   && <SqlLab />}
        {page === 'nosql-lab' && <NoSqlLab />}
      </main>
    </div>
  );
}
