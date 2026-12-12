import React, { useState, useEffect, useRef } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { Vehicle, Staff } from '../types';
import {
  Search,
  CheckCircle2,
  XCircle,
  Camera,
  LogOut,
  QrCode,
  Clock,
  Car,
} from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { format, differenceInMinutes } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

interface CheckOutProps {
  activeVehicles: Vehicle[];
  staff: Staff | null;
  initialVehicle?: Vehicle | null;
  onClearInitial: () => void;
}

function normalizePlate(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

function formatDuration(startIso: string, endIso?: string): string {
  const start = new Date(startIso);
  const end = endIso ? new Date(endIso) : new Date();
  const mins = Math.max(0, differenceInMinutes(end, start));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} menit`;
  return `${h} jam ${m} menit`;
}

export default function CheckOut({
  activeVehicles,
  staff,
  initialVehicle,
  onClearInitial,
}: CheckOutProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [completedToast, setCompletedToast] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    if (initialVehicle) {
      setSelectedVehicle(initialVehicle);
      setSearchQuery(initialVehicle.plateNumber);
      setError('');
      setCompletedToast(false);
    }
  }, [initialVehicle]);

  useEffect(() => {
    if (!scanning) return;

    const scanner = new Html5QrcodeScanner(
      'qr-checkout-reader',
      { fps: 10, qrbox: { width: 220, height: 220 } },
      false
    );
    scannerRef.current = scanner;

    scanner.render(
      (decodedText) => {
        setSearchQuery(decodedText);
        setScanning(false);
        scanner.clear().catch(() => {});
        handleSearch(decodedText);
      },
      () => {
        // Ignore frame decode misses
      }
    );

    return () => {
      scanner.clear().catch(() => {});
      scannerRef.current = null;
    };
  }, [scanning]);

  const handleSearch = async (queryOverride?: string) => {
    const raw = (queryOverride ?? searchQuery).trim();
    if (!raw) return;

    setLoading(true);
    setError('');
    setCompletedToast(false);
    setSelectedVehicle(null);

    try {
      // 1. Try matching active vehicles locally by ID, ticket suffix, plate, or owner
      const normalized = normalizePlate(raw);
      const lower = raw.toLowerCase();
      const localMatch = activeVehicles.find(
        (v) =>
          v.id === raw ||
          v.id.slice(-4).toLowerCase() === lower.replace('#', '') ||
          normalizePlate(v.plateNumber) === normalized ||
          v.plateNumber.toLowerCase().includes(lower) ||
          v.ownerName.toLowerCase().includes(lower)
      );

      if (localMatch) {
        setSelectedVehicle(localMatch);
        return;
      }

      // 2. Fallback: direct Firestore doc lookup by full QR Ticket ID
      const vRef = doc(db, 'vehicles', raw);
      const vSnap = await getDoc(vRef);
      if (vSnap.exists()) {
        const data = vSnap.data() as Omit<Vehicle, 'id'>;
        if (data.status === 'completed') {
          setError('Kendaraan dengan tiket ini sudah diproses keluar sebelumnya.');
        } else {
          setSelectedVehicle({ id: vSnap.id, ...data });
        }
      } else {
        setError('Tiket atau kendaraan aktif tidak ditemukan.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'vehicles');
    } finally {
      setLoading(false);
    }
  };

  const handleProcessCheckOut = async () => {
    if (!selectedVehicle || selectedVehicle.status === 'completed') return;
    setLoading(true);
    setError('');

    try {
      const checkOutTime = new Date().toISOString();
      const vRef = doc(db, 'vehicles', selectedVehicle.id);
      const updatePayload: Record<string, string> = {
        status: 'completed',
        checkOutTime,
        ...(staff ? { checkOutStaffId: staff.uid, checkOutStaffName: staff.name } : {}),
      };
      await updateDoc(vRef, updatePayload);
      setSelectedVehicle((prev) =>
        prev
          ? {
              ...prev,
              status: 'completed',
              checkOutTime,
              checkOutStaffName: staff?.name,
            }
          : null
      );
      setCompletedToast(true);
      onClearInitial();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `vehicles/${selectedVehicle.id}`);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedVehicle(null);
    setSearchQuery('');
    setError('');
    setCompletedToast(false);
    onClearInitial();
  };

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Search, QR Scanner, and Active Quick List */}
      <div className="lg:col-span-6 space-y-5">
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Cari Tiket atau Kendaraan</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pindai QR Code atau ketik plat nomor, nama tamu, maupun kode tiket
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="space-y-3"
          >
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Contoh: DA 1234 AB atau nama tamu..."
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl py-3 pl-10 pr-4 text-sm font-medium outline-none transition-colors"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="submit"
                disabled={loading || !searchQuery.trim()}
                className="flex-1 bg-primary-blue hover:bg-primary-hover text-white py-3 px-4 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Mencari...' : 'Cari Kendaraan'}
              </button>
              <button
                type="button"
                onClick={() => setScanning((s) => !s)}
                className={`px-4 py-3 rounded-xl font-semibold text-xs border transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  scanning
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Camera size={16} />
                {scanning ? 'Tutup Kamera' : 'Scan QR'}
              </button>
            </div>
          </form>

          {scanning && (
            <div className="pt-3 border-t border-slate-100">
              <div id="qr-checkout-reader" className="w-full rounded-lg overflow-hidden" />
              <p className="text-center text-xs text-slate-500 mt-2">
                Arahkan kamera ke QR Code pada tiket parkir tamu
              </p>
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2.5 text-xs font-medium">
              <XCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Quick Select Active Vehicles */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700">Pilih Cepat Kendaraan Parkir</h4>
            <span className="text-xs text-slate-400 tabular-nums">
              {activeVehicles.length} aktif
            </span>
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {activeVehicles.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelectedVehicle(v);
                  setError('');
                  setCompletedToast(false);
                }}
                className={`w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                  selectedVehicle?.id === v.id ? 'bg-primary-blue/5' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-md bg-primary-blue text-white font-mono font-bold text-xs flex items-center justify-center tabular-nums shrink-0">
                    {v.slot.toString().padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-xs text-slate-900 truncate">
                      {v.plateNumber}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{v.ownerName}</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                  {format(new Date(v.checkInTime), 'HH:mm', { locale: idLocale })}
                </span>
              </button>
            ))}
            {activeVehicles.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-400">
                Tidak ada kendaraan yang sedang terparkir.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Ticket Details & Confirmation */}
      <div className="lg:col-span-6">
        {selectedVehicle ? (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/70">
              <div>
                <p className="text-xs text-slate-500 font-medium">Status Kendaraan</p>
                <p
                  className={`text-sm font-bold mt-0.5 flex items-center gap-1.5 ${
                    selectedVehicle.status === 'active'
                      ? 'text-success-green'
                      : 'text-slate-600'
                  }`}
                >
                  {selectedVehicle.status === 'active' ? (
                    <>
                      <Car size={15} /> Sedang Parkir
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} /> Sudah Diserahkan
                    </>
                  )}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-slate-500">Slot</p>
                <p className="text-2xl font-mono font-bold text-primary-blue tabular-nums">
                  {selectedVehicle.slot.toString().padStart(2, '0')}
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {completedToast && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} className="shrink-0" />
                  <span>Serah terima selesai. Slot parkir kini tersedia kembali.</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-400">Nomor Plat</p>
                  <p className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {selectedVehicle.plateNumber}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Kode Tiket</p>
                  <p className="text-sm font-mono font-semibold text-slate-700 mt-1">
                    #{selectedVehicle.id.slice(-6).toUpperCase()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                <div>
                  <p className="text-xs text-slate-400">Pemilik / Tamu</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedVehicle.ownerName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Unit Kendaraan</p>
                  <p className="text-sm font-medium text-slate-700 mt-0.5">
                    {selectedVehicle.brand || '-'}
                    {selectedVehicle.vehicleType ? ` (${selectedVehicle.vehicleType})` : ''}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                <div>
                  <p className="text-xs text-slate-400">Waktu Masuk</p>
                  <p className="text-sm font-mono font-semibold text-slate-800 tabular-nums mt-0.5">
                    {format(new Date(selectedVehicle.checkInTime), 'HH:mm · dd MMM', {
                      locale: idLocale,
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Durasi Parkir</p>
                  <p className="text-sm font-mono font-semibold text-primary-blue tabular-nums mt-0.5 flex items-center gap-1">
                    <Clock size={14} />
                    {formatDuration(selectedVehicle.checkInTime, selectedVehicle.checkOutTime)}
                  </p>
                </div>
              </div>

              {(selectedVehicle.driverName || selectedVehicle.notes) && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                  {selectedVehicle.driverName && (
                    <p className="text-slate-600">
                      Driver masuk:{' '}
                      <span className="font-semibold text-slate-900">
                        {selectedVehicle.driverName}
                      </span>
                    </p>
                  )}
                  {selectedVehicle.notes && (
                    <p className="text-slate-600">
                      Catatan: <span className="text-slate-800">{selectedVehicle.notes}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 space-y-2.5">
                {selectedVehicle.status === 'active' && (
                  <button
                    type="button"
                    onClick={handleProcessCheckOut}
                    disabled={loading}
                    className="w-full bg-danger-red hover:bg-red-800 text-white py-3.5 px-5 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <LogOut size={16} />
                    {loading ? 'Memproses...' : 'Konfirmasi Pengambilan Kendaraan'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {selectedVehicle.status === 'completed'
                    ? 'Proses Kendaraan Lain'
                    : 'Reset Pencarian'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 h-80 flex flex-col items-center justify-center text-center p-8">
            <QrCode size={40} className="text-slate-300 mb-3" />
            <p className="text-sm font-bold text-slate-700">Siap Memeriksa Tiket</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
              Pindai QR Code tiket tamu, cari nomor plat, atau pilih kendaraan dari daftar aktif di sebelah kiri.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
