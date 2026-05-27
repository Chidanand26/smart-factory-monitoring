import { useState } from 'react';
import { X, Thermometer, Zap, User, Cpu, MapPin, Calendar, AlertTriangle, CheckCircle } from 'lucide-react';
import type { MachineDetail, Operator, MachineStatus } from '../types';
import { supabase } from '../lib/supabase';
import { getAlert } from '../lib/simulation';

interface MachineModalProps {
  detail: MachineDetail;
  allOperators: Operator[];
  onClose: () => void;
  onUpdated: () => void;
}

const statusConfig: Record<MachineStatus, { badge: string; dot: string }> = {
  Running: { badge: 'bg-emerald-900/60 text-emerald-300 border-emerald-700', dot: 'bg-emerald-500' },
  Idle:    { badge: 'bg-yellow-900/60 text-yellow-300 border-yellow-700',   dot: 'bg-yellow-500' },
  Fault:   { badge: 'bg-red-900/60 text-red-300 border-red-700',           dot: 'bg-red-500' },
};

export default function MachineModal({ detail, allOperators, onClose, onUpdated }: MachineModalProps) {
  const { machine, status, operator, sensors } = detail;
  const [selectedOperatorId, setSelectedOperatorId] = useState<number | null>(operator?.id ?? null);
  const [selectedStatus, setSelectedStatus] = useState<MachineStatus>(status.status);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const cfg = statusConfig[status.status];
  const alert = getAlert(status.temperature, status.vibration);

  const unassignedOps = allOperators.filter(o => o.machine_id === null || o.machine_id === machine.id);

  async function handleSave() {
    setSaving(true);
    // Update operator assignment
    if (operator && operator.id !== selectedOperatorId) {
      await supabase.from('operators').update({ machine_id: null }).eq('id', operator.id);
    }
    if (selectedOperatorId && selectedOperatorId !== operator?.id) {
      await supabase.from('operators').update({ machine_id: machine.id }).eq('id', selectedOperatorId);
    }
    if (selectedOperatorId === null && operator) {
      await supabase.from('operators').update({ machine_id: null }).eq('id', operator.id);
    }
    // Update status
    await supabase.from('machine_status')
      .update({ status: selectedStatus, last_updated: new Date().toISOString() })
      .eq('machine_id', machine.id);

    setSaving(false);
    setSaved(true);
    setTimeout(() => { setSaved(false); onUpdated(); onClose(); }, 800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-gray-700">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Cpu size={18} className="text-emerald-400" />
              <h2 className="text-white font-bold text-lg">{machine.machine_name}</h2>
            </div>
            <div className="flex items-center gap-1.5 text-gray-400 text-sm">
              <MapPin size={13} />
              {machine.location}
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-gray-700">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Alert */}
          {alert && (
            <div className="flex items-center gap-2 bg-red-900/40 border border-red-700/50 rounded-xl px-4 py-3 text-sm text-red-300">
              <AlertTriangle size={15} className="shrink-0" />
              <span className="font-medium">{alert}</span>
            </div>
          )}

          {/* Status & Metrics */}
          <div>
            <h3 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3">Live Readings</h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-gray-800 rounded-xl p-3 text-center">
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.badge}`}>
                  <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                  {status.status}
                </div>
                <p className="text-gray-500 text-xs mt-1">Status</p>
              </div>
              <div className="bg-gray-800 rounded-xl p-3 text-center">
                <div className="flex items-center justify-center gap-1">
                  <Thermometer size={13} className="text-orange-400" />
                  <span className={`text-lg font-bold ${status.temperature > 80 ? 'text-red-400' : 'text-white'}`}>{status.temperature}°C</span>
                </div>
                <p className="text-gray-500 text-xs mt-0.5">Temperature</p>
              </div>
              <div className="bg-gray-800 rounded-xl p-3 text-center">
                <div className="flex items-center justify-center gap-1">
                  <Zap size={13} className="text-blue-400" />
                  <span className={`text-lg font-bold ${status.vibration > 4.5 ? 'text-red-400' : 'text-white'}`}>{status.vibration}</span>
                </div>
                <p className="text-gray-500 text-xs mt-0.5">Vib. m/s²</p>
              </div>
            </div>
            <p className="text-gray-600 text-xs mt-2 flex items-center gap-1">
              <Calendar size={11} />
              Last updated: {new Date(status.last_updated).toLocaleTimeString()}
            </p>
          </div>

          {/* Sensors */}
          <div>
            <h3 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3">Installed Sensors</h3>
            <div className="flex flex-wrap gap-2">
              {sensors.map(s => (
                <div key={s.id} className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-xs text-gray-300">
                  {s.sensor_type} <span className="text-gray-500">· {(s.accuracy * 100).toFixed(0)}% acc.</span>
                </div>
              ))}
            </div>
          </div>

          {/* Update Status */}
          <div>
            <h3 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3">Update Machine Status</h3>
            <div className="flex gap-2">
              {(['Running', 'Idle', 'Fault'] as MachineStatus[]).map(s => (
                <button
                  key={s}
                  onClick={() => setSelectedStatus(s)}
                  className={`flex-1 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    selectedStatus === s
                      ? s === 'Running' ? 'bg-emerald-600 border-emerald-500 text-white'
                        : s === 'Idle' ? 'bg-yellow-600 border-yellow-500 text-white'
                        : 'bg-red-600 border-red-500 text-white'
                      : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Operator Assignment */}
          <div>
            <h3 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3">Assign Operator</h3>
            <div className="space-y-2">
              <button
                onClick={() => setSelectedOperatorId(null)}
                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                  selectedOperatorId === null
                    ? 'bg-gray-600 border-gray-400 text-white'
                    : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700'
                }`}
              >
                <User size={14} />
                Unassigned
              </button>
              {unassignedOps.map(op => (
                <button
                  key={op.id}
                  onClick={() => setSelectedOperatorId(op.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                    selectedOperatorId === op.id
                      ? 'bg-emerald-700 border-emerald-500 text-white'
                      : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <User size={14} />
                    {op.operator_name}
                  </div>
                  <span className="text-xs text-gray-400">{op.experience} yrs exp.</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 pb-5">
          <button
            onClick={handleSave}
            disabled={saving || saved}
            className="w-full py-3 rounded-xl font-semibold text-sm transition-all bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {saved ? <><CheckCircle size={16} /> Saved!</> : saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
