export type MachineStatus = 'Running' | 'Idle' | 'Fault';

export interface Machine {
  id: number;
  machine_name: string;
  location: string;
  created_at: string;
}

export interface Operator {
  id: number;
  operator_name: string;
  experience: number;
  machine_id: number | null;
  created_at: string;
}

export interface Sensor {
  id: number;
  sensor_type: string;
  accuracy: number;
  created_at: string;
}

export interface MachineSensorMap {
  id: number;
  machine_id: number;
  sensor_id: number;
  installation_date: string;
  sensors?: Sensor;
}

export interface MachineStatusRow {
  id: number;
  machine_id: number;
  status: MachineStatus;
  temperature: number;
  vibration: number;
  last_updated: string;
}

export interface MachineDetail {
  machine: Machine;
  status: MachineStatusRow;
  operator: Operator | null;
  sensors: Sensor[];
}

export interface SensorLog {
  _id?: string;
  machineId: number;
  machineName: string;
  temperature: number;
  vibration: number;
  pressure: number;
  status: MachineStatus;
  timestamp: string;
}
