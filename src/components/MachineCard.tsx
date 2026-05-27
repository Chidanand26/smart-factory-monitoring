import { Thermometer, Zap, User, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import type { MachineDetail } from '../types';
import { getAlert } from '../lib/simulation';

interface MachineCardProps {
  detail: MachineDetail;
  onClick: () => void;
}

const statusConfig = {
  Running: { color: 'bg-emerald-500', text: 'text-emerald-400', border: 'border-emerald-500/40', glow: 'shadow-emerald-500/20', icon: <CheckCircle size={12} /> },
  Idle:    { color: 'bg-yellow-500',  text: 'text-yellow-400',  border: 'border-yellow-500/40',  glow: 'shadow-yellow-500/20',  icon: <Clock size={12} /> },
  Fault:   { color: 'bg-red-500',     text: 'text-red-400',     border: 'border-red-500/40',     glow: 'shadow-red-500/20',     icon: <AlertTriangle size={12} /> },
};

export default function MachineCard({ detail, onClick }: MachineCardProps) {
  const { machine, status, operator, sensors } = detail;
  const cfg = statusConfig[status.status];
  const alert = getAlert(status.temperature, status.vibration);

  return (
    <button
      onClick={onClick}
      className={`w-full text-left bg-gray-800 border ${cfg.border} rounded-xl p-4 shadow-lg ${cfg.glow} hover:scale-[1.02] hover:brightness-110 transition-all duration-200 cursor-pointer group`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="text-white font-semibold text-sm leading-tight">{machine.machine_name}</h3>
          <p className="text-gray-400 text-xs mt-0.5">{machine.location}</p>
        </div>
        <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${cfg.text} bg-gray-700/60`}>
          <span className={`w-2 h-2 rounded-full ${cfg.color} ${status.status === 'Running' ? 'animate-pulse' : ''}`} />
          {cfg.icon}
          {status.status}
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="bg-gray-700/50 rounded-lg p-2.5">
          <div className="flex items-center gap-1 text-gray-400 text-xs mb-1">
            <Thermometer size={11} />
            Temperature
          </div>
          <p className={`text-lg font-bold ${status.temperature > 80 ? 'text-red-400' : status.temperature > 65 ? 'text-yellow-400' : 'text-emerald-400'}`}>
            {status.temperature}°C
          </p>
        </div>
        <div className="bg-gray-700/50 rounded-lg p-2.5">
          <div className="flex items-center gap-1 text-gray-400 text-xs mb-1">
            <Zap size={11} />
            Vibration
          </div>
          <p className={`text-lg font-bold ${status.vibration > 4.5 ? 'text-red-400' : status.vibration > 2.5 ? 'text-yellow-400' : 'text-emerald-400'}`}>
            {status.vibration} m/s²
          </p>
        </div>
      </div>

      {/* Operator & Sensors */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs text-gray-300">
          <User size={11} className="text-gray-400 shrink-0" />
          <span className="truncate">{operator ? operator.operator_name : <span className="text-gray-500 italic">Unassigned</span>}</span>
          {operator && <span className="text-gray-500">· {operator.experience}yr</span>}
        </div>
        <div className="flex flex-wrap gap-1">
          {sensors.slice(0, 3).map(s => (
            <span key={s.id} className="text-xs bg-gray-700 text-gray-300 px-1.5 py-0.5 rounded">
              {s.sensor_type.replace(' Sensor', '')}
            </span>
          ))}
          {sensors.length > 3 && <span className="text-xs text-gray-500">+{sensors.length - 3}</span>}
        </div>
      </div>

      {/* Alert Banner */}
      {alert && (
        <div className="mt-2.5 flex items-center gap-1.5 bg-red-900/40 border border-red-700/50 rounded-lg px-2.5 py-1.5 text-xs text-red-300">
          <AlertTriangle size={11} className="shrink-0" />
          {alert}
        </div>
      )}

      <p className="text-gray-600 text-xs mt-2 group-hover:text-gray-400 transition-colors">Click to manage →</p>
    </button>
  );
}
