import { useState } from 'react';
import { RefreshCw, Wifi, AlertTriangle } from 'lucide-react';
import type { MachineDetail, Operator } from '../types';
import MachineCard from '../components/MachineCard';
import MachineModal from '../components/MachineModal';

interface FactoryFloorProps {
  machines: MachineDetail[];
  allOperators: Operator[];
  loading: boolean;
  onRefresh: () => void;
}

export default function FactoryFloor({ machines, allOperators, loading, onRefresh }: FactoryFloorProps) {
  const [selected, setSelected] = useState<MachineDetail | null>(null);

  const running = machines.filter(m => m.status.status === 'Running').length;
  const faults  = machines.filter(m => m.status.status === 'Fault').length;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-bold">Factory Floor</h1>
          <p className="text-gray-400 text-sm mt-0.5">Live machine monitoring — click any machine to manage it</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-900/30 border border-emerald-800 px-3 py-1.5 rounded-full">
            <Wifi size={12} className="animate-pulse" />
            Live
          </div>
          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 text-gray-400 hover:text-white text-xs bg-gray-800 border border-gray-700 px-3 py-1.5 rounded-full transition-colors"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Quick Stats Bar */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-center">
          <p className="text-2xl font-bold text-white">{machines.length}</p>
          <p className="text-gray-400 text-xs">Total Machines</p>
        </div>
        <div className="bg-gray-800 border border-emerald-800/50 rounded-xl px-4 py-3 text-center">
          <p className="text-2xl font-bold text-emerald-400">{running}</p>
          <p className="text-gray-400 text-xs">Running</p>
        </div>
        <div className="bg-gray-800 border border-red-800/50 rounded-xl px-4 py-3 text-center">
          <div className="flex items-center justify-center gap-1.5">
            <p className="text-2xl font-bold text-red-400">{faults}</p>
            {faults > 0 && <AlertTriangle size={14} className="text-red-400 animate-pulse" />}
          </div>
          <p className="text-gray-400 text-xs">Faults</p>
        </div>
      </div>

      {/* Machine Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-gray-800 border border-gray-700 rounded-xl p-4 animate-pulse h-52" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {machines.map(detail => (
            <MachineCard
              key={detail.machine.id}
              detail={detail}
              onClick={() => setSelected(detail)}
            />
          ))}
        </div>
      )}

      {/* Floor Legend */}
      <div className="mt-6 flex items-center gap-6 text-xs text-gray-500">
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500" />Running</div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-yellow-500" />Idle</div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500" />Fault</div>
        <div className="flex items-center gap-1.5 ml-auto"><span className="text-gray-600">Temp &gt; 80°C = Overheating · Vib &gt; 4.5 m/s² = Critical</span></div>
      </div>

      {/* Modal */}
      {selected && (
        <MachineModal
          detail={selected}
          allOperators={allOperators}
          onClose={() => setSelected(null)}
          onUpdated={onRefresh}
        />
      )}
    </div>
  );
}
