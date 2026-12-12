export type ParkingStatus = 'active' | 'completed';

export type VehicleCategory = 'Sedan' | 'SUV / MPV' | 'Minibus' | 'Lainnya';

export interface Vehicle {
  id: string;
  ownerName: string;
  plateNumber: string;
  brand: string;
  vehicleType?: VehicleCategory;
  slot: number;
  checkInTime: string;
  checkOutTime?: string;
  status: ParkingStatus;
  staffId: string;
  staffName: string;
  driverId?: string;
  driverName?: string;
  checkOutStaffId?: string;
  checkOutStaffName?: string;
  notes?: string;
}

export interface Staff {
  uid: string;
  name: string;
  role: 'admin' | 'staff';
  email?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  status: 'available' | 'on-duty' | 'off';
}

export interface DutySchedule {
  id: string;
  date: string; // YYYY-MM-DD
  shift: 'Pagi' | 'Siang' | 'Malam' | 'Full Day';
  staffIds: string[];
  driverIds: string[];
  note?: string;
}

export interface SystemConfig {
  totalSlots: number;
  locationName?: string;
  ticketFooter?: string;
}

export type AppTab =
  | 'dashboard'
  | 'checkin'
  | 'checkout'
  | 'reports'
  | 'management'
  | 'settings';
