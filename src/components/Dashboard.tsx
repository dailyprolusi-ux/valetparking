import React, { useState, useEffect } from 'react';
import { Vehicle, Driver, DutySchedule } from '../types';
import {
  Car,
  Search,
  Clock,
  ArrowUpRight,
  PlusCircle,
  UserCheck,
  CalendarClock,
} from 'lucide-react';
import { format, differenceInMinutes } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

interface DashboardProps {
  activeVehicles: Vehicle[];
  totalSlots: number;
  drivers: Driver[];
  todaySchedules: DutySchedule[];
  onQuickCheckIn: (slotNum: number) => void;
  onQuickCheckOut: (vehicle: Vehicle) => void;
}

function formatDuration(checkInIso: string, nowMs: number): string {
  const mins = Math.max(0, differenceInMinutes(new Date(nowMs), new Date(checkInIso)));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem} mnt`;
  return `${hours}j ${rem}m`;
}

export default function Dashboard({
  activeVehicles,
  totalSlots,
  drivers,
  todaySchedules,
  onQuickCheckIn,
  onQuickCheckOut,
}: DashboardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Refresh live duration every minute
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const occupiedCount = activeVehicles.length;
  const freeCount = Math.max(0, totalSlots - occupiedCount);
  const maxOccupiedSlot = activeVehicles.reduce((max, v) => Math.max(max, v.slot), 0);
  const displaySlotCount = Math.max(totalSlots, maxOccupiedSlot);
  const availableDrivers = drivers.filter((d) => d.status === 'available').length;

  const filteredVehicles = activeVehicles.filter((v) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      v.plateNumber.toLowerCase().includes(q) ||
      v.ownerName.toLowerCase().includes(q) ||
      (v.brand || '').toLowerCase().includes(q) ||
      `slot ${v.slot}`.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Kapasitas Slot</p>
          <p className="text-2xl md:text-3xl font-bold text-slate-900 mt-1.5 font-mono tabular-nums">
            {totalSlots.toString().padStart(2, '0')}
          </p>
          <p className="text-xs text-slate-400 mt-1">Total area valet</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Sedang Terparkir</p>
          <p className="text-2xl md:text-3xl font-bold text-danger-red mt-1.5 font-mono tabular-nums">
            {occupiedCount.toString().padStart(2, '0')}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Okupansi {totalSlots > 0 ? Math.min(100, Math.round((occupiedCount / totalSlots) * 100)) : 0}%
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Slot Tersedia</p>
          <p className="text-2xl md:text-3xl font-bold text-success-green mt-1.5 font-mono tabular-nums">
            {freeCount.toString().padStart(2, '0')}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {freeCount > 0 ? 'Siap menerima tamu' : 'Area parkir penuh'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Driver Siaga</p>
          <p className="text-2xl md:text-3xl font-bold text-primary-blue mt-1.5 font-mono tabular-nums">
            {availableDrivers.toString().padStart(2, '0')}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Dari {drivers.length} driver terdaftar
          </p>
        </div>
      </div>

      {/* Main Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Slot Map + Today's Duty */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Peta Slot Parkir</h3>
                <p className="text-xs text-slate-500">Klik slot untuk masuk atau proses keluar</p>
              </div>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {freeCount} kosong
              </span>
            </div>

            <div className="p-4 space-y-2.5 max-h-[420px] overflow-y-auto">
              {Array.from({ length: displaySlotCount }).map((_, idx) => {
                const slotNum = idx + 1;
                const vehicle = activeVehicles.find((v) => v.slot === slotNum);
                const isOccupied = Boolean(vehicle);
                const isOverflow = slotNum > totalSlots;

                if (isOccupied && vehicle) {
                  return (
                    <button
                      key={slotNum}
                      type="button"
                      onClick={() => onQuickCheckOut(vehicle)}
                      className="w-full text-left flex items-center gap-4 p-3.5 rounded-xl border border-red-200 bg-red-50/40 hover:bg-red-50 transition-colors cursor-pointer group"
                    >
                      <div className="w-10 h-10 rounded-lg bg-primary-blue text-white flex items-center justify-center font-mono font-bold text-sm tabular-nums shrink-0">
                        {slotNum.toString().padStart(2, '0')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-slate-900 truncate">
                            {vehicle.plateNumber}
                          </span>
                          {isOverflow && (
                            <span className="text-[11px] font-medium text-amber-700">
                              · Slot ekstra
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 truncate mt-0.5">
                          {vehicle.ownerName}
                          {vehicle.brand ? ` · ${vehicle.brand}` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums block">
                          {formatDuration(vehicle.checkInTime, nowMs)}
                        </span>
                        <span className="text-[11px] font-semibold text-danger-red inline-flex items-center gap-0.5 group-hover:underline">
                          Keluar <ArrowUpRight size={12} />
                        </span>
                      </div>
                    </button>
                  );
                }

                return (
                  <button
                    key={slotNum}
                    type="button"
                    onClick={() => onQuickCheckIn(slotNum)}
                    className="w-full text-left flex items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-emerald-50/50 hover:border-emerald-300 transition-colors cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center font-mono font-bold text-sm tabular-nums shrink-0 group-hover:border-emerald-300 group-hover:text-success-green">
                      {slotNum.toString().padStart(2, '0')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-700 group-hover:text-success-green">
                        Slot Tersedia
                      </p>
                      <p className="text-xs text-slate-400">
                        Klik untuk terima kendaraan di slot {slotNum}
                      </p>
                    </div>
                    <PlusCircle
                      size={18}
                      className="text-slate-300 group-hover:text-success-green shrink-0"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Today's Duty Schedule Card */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock size={16} className="text-primary-blue" />
                <h3 className="text-sm font-bold text-slate-900">Piket Hari Ini</h3>
              </div>
              <span className="text-xs text-slate-500">
                {format(new Date(), 'dd MMM yyyy', { locale: idLocale })}
              </span>
            </div>

            <div className="p-4">
              {todaySchedules.length > 0 ? (
                <div className="space-y-3">
                  {todaySchedules.map((sch) => {
                    const assignedDrivers = sch.driverIds
                      .map((id) => drivers.find((d) => d.id === id)?.name)
                      .filter(Boolean);
                    return (
                      <div
                        key={sch.id}
                        className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primary-blue">
                            Shift {sch.shift}
                          </span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {sch.driverIds.length} driver · {sch.staffIds.length} petugas
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Driver:{' '}
                          <span className="font-medium text-slate-900">
                            {assignedDrivers.length > 0 ? assignedDrivers.join(', ') : '-'}
                          </span>
                        </p>
                        {sch.note && (
                          <p className="text-xs text-slate-500">{sch.note}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-4 text-center">
                  <UserCheck size={20} className="mx-auto text-slate-300 mb-1.5" />
                  <p className="text-xs text-slate-500">
                    Belum ada jadwal piket khusus hari ini.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Active Vehicles Data Table */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Kendaraan Aktif</h3>
              <p className="text-xs text-slate-500 tabular-nums">
                Menampilkan {filteredVehicles.length} dari {activeVehicles.length} kendaraan terparkir
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari plat, pemilik, merek..."
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-lg py-2 pl-9 pr-3 text-xs outline-none transition-colors"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Slot</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Kendaraan</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Pemilik</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600">Masuk & Durasi</th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-600 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map((vehicle) => (
                  <tr key={vehicle.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-lg bg-primary-blue text-white font-mono font-bold text-xs flex items-center justify-center tabular-nums shrink-0">
                          {vehicle.slot.toString().padStart(2, '0')}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          #{vehicle.id.slice(-4).toUpperCase()}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <p className="font-mono font-bold text-sm text-slate-900">
                        {vehicle.plateNumber}
                      </p>
                      <p className="text-xs text-slate-500 truncate max-w-[180px]">
                        {vehicle.brand || 'Tidak ada keterangan'}
                        {vehicle.vehicleType ? ` · ${vehicle.vehicleType}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <p className="text-sm font-semibold text-slate-800">{vehicle.ownerName}</p>
                      <p className="text-xs text-slate-500">
                        {vehicle.driverName
                          ? `Driver: ${vehicle.driverName}`
                          : `Petugas: ${vehicle.staffName}`}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <p className="text-xs font-mono font-semibold text-slate-800 tabular-nums flex items-center gap-1">
                        <Clock size={12} className="text-slate-400" />
                        {format(new Date(vehicle.checkInTime), 'HH:mm', { locale: idLocale })}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {formatDuration(vehicle.checkInTime, nowMs)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-middle text-right">
                      <button
                        type="button"
                        onClick={() => onQuickCheckOut(vehicle)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-danger-red hover:text-danger-red text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Proses Keluar
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredVehicles.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-14 text-center">
                      <Car size={32} className="mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-semibold text-slate-700">
                        {searchTerm
                          ? 'Kendaraan tidak ditemukan'
                          : 'Belum ada kendaraan terparkir'}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {searchTerm
                          ? 'Coba kata kunci plat nomor atau nama pemilik lain.'
                          : 'Gunakan menu Terima Kendaraan atau klik slot tersedia untuk mencatat tamu masuk.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
