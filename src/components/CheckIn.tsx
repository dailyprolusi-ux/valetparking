import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Vehicle, Staff, Driver, SystemConfig, VehicleCategory } from '../types';
import {
  User as UserIcon,
  Car,
  Ticket,
  Printer,
  CheckCircle2,
  ArrowLeft,
  PlusCircle,
  AlertCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

interface CheckInProps {
  activeVehicles: Vehicle[];
  totalSlots: number;
  staff: Staff | null;
  drivers: Driver[];
  config: SystemConfig;
  initialSlot?: number | null;
  onSuccessDone: () => void;
}

const VEHICLE_CATEGORIES: VehicleCategory[] = ['SUV / MPV', 'Sedan', 'Minibus', 'Lainnya'];

export default function CheckIn({
  activeVehicles,
  totalSlots,
  staff,
  drivers,
  config,
  initialSlot,
  onSuccessDone,
}: CheckInProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastTicket, setLastTicket] = useState<Vehicle | null>(null);

  const [ownerName, setOwnerName] = useState('');
  const [plateA, setPlateA] = useState('DA');
  const [plateB, setPlateB] = useState('');
  const [plateC, setPlateC] = useState('');
  const [brand, setBrand] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleCategory>('SUV / MPV');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [notes, setNotes] = useState('');

  const occupiedSlots = new Set(activeVehicles.map((v) => v.slot));
  const availableSlots = Array.from({ length: totalSlots }, (_, i) => i + 1).filter(
    (s) => !occupiedSlots.has(s)
  );

  // Sync default or preselected slot
  useEffect(() => {
    if (initialSlot && !occupiedSlots.has(initialSlot) && initialSlot <= totalSlots) {
      setSelectedSlot(initialSlot);
    } else if (selectedSlot === null || occupiedSlots.has(selectedSlot) || selectedSlot > totalSlots) {
      setSelectedSlot(availableSlots[0] ?? null);
    }
  }, [initialSlot, totalSlots, activeVehicles.length]);

  const activeDrivers = drivers.filter((d) => d.status !== 'off');

  const formattedPlate = [plateA.trim(), plateB.trim(), plateC.trim()]
    .filter(Boolean)
    .join(' ')
    .toUpperCase()
    .slice(0, 19);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!staff) {
      setErrorMsg('Sesi petugas tidak ditemukan. Silakan muat ulang halaman.');
      return;
    }
    const cleanOwner = ownerName.trim().slice(0, 99);
    if (!cleanOwner) {
      setErrorMsg('Nama pemilik atau tamu wajib diisi.');
      return;
    }
    if (!plateB.trim()) {
      setErrorMsg('Nomor polisi kendaraan wajib diisi.');
      return;
    }
    if (!selectedSlot || occupiedSlots.has(selectedSlot)) {
      setErrorMsg('Slot parkir tidak tersedia atau penuh. Pilih slot kosong lainnya.');
      return;
    }

    setLoading(true);
    try {
      const checkInTime = new Date().toISOString();
      const chosenDriver = drivers.find((d) => d.id === selectedDriverId);

      const newVehicle: Omit<Vehicle, 'id'> = {
        ownerName: cleanOwner,
        plateNumber: formattedPlate,
        brand: brand.trim().slice(0, 99),
        vehicleType,
        slot: selectedSlot,
        checkInTime,
        status: 'active',
        staffId: staff.uid,
        staffName: staff.name,
        ...(chosenDriver ? { driverId: chosenDriver.id, driverName: chosenDriver.name } : {}),
        ...(notes.trim() ? { notes: notes.trim().slice(0, 280) } : {}),
      };

      const docRef = await addDoc(collection(db, 'vehicles'), newVehicle);
      setLastTicket({ id: docRef.id, ...newVehicle });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'vehicles');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setOwnerName('');
    setPlateA('DA');
    setPlateB('');
    setPlateC('');
    setBrand('');
    setVehicleType('SUV / MPV');
    setSelectedDriverId('');
    setNotes('');
    setErrorMsg('');
    setLastTicket(null);
  };

  if (lastTicket) {
    return (
      <div className="max-w-lg mx-auto py-4">
        <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 flex flex-col items-center">
          <div className="flex items-center gap-2 text-success-green font-semibold text-sm mb-6 print:hidden">
            <CheckCircle2 size={18} />
            <span>Kendaraan berhasil dicatat di Slot {lastTicket.slot.toString().padStart(2, '0')}</span>
          </div>

          {/* Thermal Ticket Preview */}
          <div
            id="thermal-ticket"
            className="bg-white border border-dashed border-slate-400 p-6 w-full max-w-[300px] text-center text-slate-900 print:border-none print:p-2"
          >
            <div className="border-b border-slate-200 pb-3 mb-4">
              <h4 className="font-bold text-sm uppercase tracking-wide">
                {config.locationName || 'Kanwil Kemenkum Kalsel'}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Tiket Valet Parking</p>
            </div>

            <div className="space-y-2.5 text-left text-xs mb-4">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">No. Tiket</span>
                <span className="font-mono font-bold">
                  VLT-{format(new Date(lastTicket.checkInTime), 'yyMM')}-
                  {lastTicket.id.slice(-4).toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Plat Nomor</span>
                <span className="font-mono font-bold">{lastTicket.plateNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Pemilik</span>
                <span className="font-semibold text-right truncate max-w-[160px]">
                  {lastTicket.ownerName}
                </span>
              </div>
              {lastTicket.brand && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Kendaraan</span>
                  <span className="text-right truncate max-w-[160px]">{lastTicket.brand}</span>
                </div>
              )}
              {lastTicket.driverName && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Driver</span>
                  <span className="font-medium text-right">{lastTicket.driverName}</span>
                </div>
              )}
            </div>

            <div className="py-3 border-y border-dashed border-slate-300 my-4">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Nomor Slot
              </p>
              <p className="text-5xl font-mono font-bold text-primary-blue tabular-nums mt-1">
                {lastTicket.slot.toString().padStart(2, '0')}
              </p>
            </div>

            <div className="flex justify-center my-4">
              <div className="p-2 bg-white border border-slate-200 rounded-lg">
                <QRCodeSVG value={lastTicket.id} size={132} level="M" />
              </div>
            </div>

            <p className="text-[11px] font-mono text-slate-600 tabular-nums mb-3">
              Masuk: {format(new Date(lastTicket.checkInTime), 'HH:mm · dd MMM yyyy', { locale: idLocale })}
            </p>

            <p className="text-[10px] text-slate-500 leading-relaxed border-t border-slate-200 pt-3">
              {config.ticketFooter ||
                'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full mt-6 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 border border-primary-blue text-primary-blue hover:bg-primary-blue/5 py-2.5 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
            >
              <Printer size={15} />
              Cetak Tiket
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="flex items-center justify-center gap-2 bg-primary-blue hover:bg-primary-hover text-white py-2.5 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
            >
              <PlusCircle size={15} />
              Input Baru
            </button>
            <button
              type="button"
              onClick={onSuccessDone}
              className="flex items-center justify-center gap-2 border border-slate-200 text-slate-700 hover:bg-slate-50 py-2.5 px-4 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
            >
              <ArrowLeft size={15} />
              Ringkasan
            </button>
          </div>
        </div>

        <style>{`
          @media print {
            body * { visibility: hidden; }
            #thermal-ticket, #thermal-ticket * {
              visibility: visible;
            }
            #thermal-ticket {
              position: fixed;
              left: 0;
              top: 0;
              width: 80mm;
              border: none;
              box-shadow: none;
            }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Vehicle & Guest Information */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Identitas Tamu & Kendaraan</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Lengkapi data kendaraan untuk penerbitan tiket QR valet
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Pemilik / Tamu <span className="text-danger-red">*</span>
            </label>
            <div className="relative">
              <UserIcon
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                required
                maxLength={95}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Contoh: Bpk. Hendra Wijaya"
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 pl-10 pr-4 text-sm font-medium outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nomor Polisi <span className="text-danger-red">*</span>
            </label>
            <div className="grid grid-cols-12 gap-2.5">
              <input
                type="text"
                maxLength={3}
                value={plateA}
                onChange={(e) => setPlateA(e.target.value.toUpperCase())}
                placeholder="DA"
                className="col-span-3 bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 text-center font-mono font-bold text-base uppercase outline-none transition-colors"
              />
              <input
                type="text"
                required
                maxLength={6}
                value={plateB}
                onChange={(e) => setPlateB(e.target.value.toUpperCase())}
                placeholder="1234"
                className="col-span-5 bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 text-center font-mono font-bold text-base uppercase outline-none transition-colors"
              />
              <input
                type="text"
                maxLength={4}
                value={plateC}
                onChange={(e) => setPlateC(e.target.value.toUpperCase())}
                placeholder="AB"
                className="col-span-4 bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 text-center font-mono font-bold text-base uppercase outline-none transition-colors"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Pratinjau plat: <span className="font-mono font-semibold text-slate-600">{formattedPlate || '-'}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jenis Kendaraan
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleCategory)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 px-3.5 text-sm font-medium outline-none transition-colors"
              >
                {VEHICLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Merek & Warna Mobil
              </label>
              <div className="relative">
                <Car
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  maxLength={95}
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Toyota Fortuner Hitam"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 pl-10 pr-4 text-sm font-medium outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Driver Valet (Opsional)
              </label>
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 px-3.5 text-sm font-medium outline-none transition-colors"
              >
                <option value="">-- Pilih Driver --</option>
                {activeDrivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.status === 'available' ? 'Siaga' : 'Bertugas'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan Kunci / Kondisi
              </label>
              <input
                type="text"
                maxLength={250}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Kunci dititip di pos"
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 px-3.5 text-sm font-medium outline-none transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Right: Slot Picker & Confirmation */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Pilih Slot Parkir</h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {availableSlots.length} dari {totalSlots} slot tersedia
              </p>
            </div>
            <Ticket size={18} className="text-primary-blue" />
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-4 gap-2 max-h-56 overflow-y-auto p-1">
            {Array.from({ length: totalSlots }, (_, i) => i + 1).map((slotNum) => {
              const isOccupied = occupiedSlots.has(slotNum);
              const isSelected = selectedSlot === slotNum;
              return (
                <button
                  key={slotNum}
                  type="button"
                  disabled={isOccupied}
                  onClick={() => setSelectedSlot(slotNum)}
                  className={`py-2.5 rounded-lg font-mono font-bold text-sm tabular-nums border transition-colors ${
                    isOccupied
                      ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed line-through'
                      : isSelected
                        ? 'bg-primary-blue border-primary-blue text-white cursor-pointer'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-primary-blue cursor-pointer'
                  }`}
                >
                  {slotNum.toString().padStart(2, '0')}
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Slot Terpilih</p>
              <p className="text-2xl font-mono font-bold text-primary-blue tabular-nums mt-0.5">
                {selectedSlot ? `Slot ${selectedSlot.toString().padStart(2, '0')}` : 'Penuh'}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              <p>Petugas Penerima</p>
              <p className="font-semibold text-slate-800 mt-0.5">{staff?.name || '-'}</p>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || availableSlots.length === 0 || !selectedSlot}
            className="w-full bg-primary-blue hover:bg-primary-hover text-white py-3.5 px-5 rounded-xl font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading
              ? 'Menyimpan & Membuat Tiket...'
              : availableSlots.length === 0
                ? 'Semua Slot Parkir Penuh'
                : 'Simpan & Terbitkan Tiket QR'}
          </button>
        </div>
      </form>
    </div>
  );
}
