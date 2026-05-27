import type { MachineStatus } from '../types';

export function randomTemperature(status: MachineStatus): number {
  if (status === 'Running') return +(55 + Math.random() * 40).toFixed(1); // 55-95
  if (status === 'Idle')    return +(30 + Math.random() * 20).toFixed(1); // 30-50
  return +(82 + Math.random() * 18).toFixed(1); // Fault: 82-100
}

export function randomVibration(status: MachineStatus): number {
  if (status === 'Running') return +(1.0 + Math.random() * 2.5).toFixed(2);
  if (status === 'Idle')    return +(0.0 + Math.random() * 0.5).toFixed(2);
  return +(4.5 + Math.random() * 3.0).toFixed(2); // Fault: high vibration
}

export function randomPressure(): number {
  return +(1.0 + Math.random() * 4.0).toFixed(2);
}

export function randomStatus(): MachineStatus {
  const r = Math.random();
  if (r < 0.55) return 'Running';
  if (r < 0.80) return 'Idle';
  return 'Fault';
}

export function getAlert(temperature: number, vibration: number): string | null {
  if (temperature > 85) return 'Overheating Alert';
  if (vibration > 5.0)  return 'Severe Vibration Warning';
  if (temperature > 75) return 'High Temperature Warning';
  if (vibration > 3.5)  return 'Maintenance Warning';
  return null;
}
