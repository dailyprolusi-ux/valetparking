import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { SystemConfig, Staff } from '../types';
import { CheckCircle2, AlertCircle, LogOut, Save } from 'lucide-react';

interface SettingsViewProps {
  config: SystemConfig;
  activeSlotCount: number;
  highestOccupiedSlot: number;
  isAdmin: boolean;
  staffProfile: Staff | null;
  onProfileUpdated: (updated: Staff) => void;
  onLogout: () => void;
}

export default function SettingsView({
  config,
  activeSlotCount,
  highestOccupiedSlot,
  isAdmin,
  staffProfile,
  onProfileUpdated,
  onLogout,
}: SettingsViewProps) {
  const [slots, setSlots] = useState(config.totalSlots);
  const [locationName, setLocationName] = useState(
    config.locationName || 'Kanwil Kemenkum Kalsel'
  );
  const [ticketFooter, setTicketFooter] = useState(
    config.ticketFooter ||
      'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.'
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [displayName, setDisplayName] = useState(staffProfile?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    setSlots(config.totalSlots);
    setLocationName(config.locationName || 'Kanwil Kemenkum Kalsel');
    setTicketFooter(
      config.ticketFooter ||
        'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.'
    );
  }, [config]);

  useEffect(() => {
    if (staffProfile?.name) {
      setDisplayName(staffProfile.name);
    }
  }, [staffProfile?.name]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigMsg(null);

    if (slots < 1 || slots > 100) {
      setConfigMsg({ type: 'error', text: 'Jumlah slot harus antara 1 hingga 100.' });
      return;
    }
    if (slots < highestOccupiedSlot) {
      setConfigMsg({
        type: 'error',
        text: `Slot #${highestOccupiedSlot} sedang terpakai. Kosongkan slot tersebut terlebih dahulu sebelum menurunkan kapasitas.`,
      });
      return;
    }

    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'config', 'general'), {
        totalSlots: slots,
        locationName: locationName.trim() || 'Kanwil Kemenkum Kalsel',
        ticketFooter:
          ticketFooter.trim() ||
          'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.',
      });
      setConfigMsg({ type: 'success', text: 'Pengaturan sistem berhasil disimpan.' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/general');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile || !displayName.trim()) return;
    setSavingProfile(true);
    setProfileMsg(null);

    try {
      const trimmed = displayName.trim();
      await updateDoc(doc(db, 'staff', staffProfile.uid), {
        name: trimmed,
      });
      onProfileUpdated({ ...staffProfile, name: trimmed });
      setProfileMsg('Nama tampilan berhasil diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staff/${staffProfile.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* System Configuration (Admin) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Kapasitas & Identitas Tiket</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAdmin
              ? 'Atur jumlah slot parkir valet dan teks yang tercetak di tiket QR'
              : 'Pengaturan ini dikelola oleh Administrator'}
          </p>
        </div>

        <form onSubmit={handleSaveConfig} className="p-6 space-y-5">
          {configMsg && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                configMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {configMsg.type === 'success' ? (
                <CheckCircle2 size={16} className="shrink-0" />
              ) : (
                <AlertCircle size={16} className="shrink-0" />
              )}
              <span>{configMsg.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Total Kapasitas Slot Parkir
              </label>
              <input
                type="number"
                min={1}
                max={100}
                disabled={!isAdmin}
                value={slots}
                onChange={(e) => setSlots(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-4 py-2.5 font-mono font-bold text-base text-slate-900 outline-none disabled:opacity-60"
              />
              <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                Sedang terisi saat ini: {activeSlotCount} kendaraan
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Instansi / Lokasi
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={80}
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Kaki pada Tiket Cetak
            </label>
            <textarea
              rows={2}
              disabled={!isAdmin}
              maxLength={200}
              value={ticketFooter}
              onChange={(e) => setTicketFooter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none disabled:opacity-60 resize-none"
            />
          </div>

          {isAdmin && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 bg-primary-blue hover:bg-primary-hover text-white px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Save size={15} />
                {savingConfig ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Account & Profile Settings */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Profil Petugas & Sesi</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Informasi akun yang sedang aktif di perangkat ini
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
          {profileMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{profileMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Tampilan
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-4 py-2.5 text-sm font-medium outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email & Peran
              </label>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-600 flex items-center justify-between gap-2">
                <span className="font-mono truncate">{staffProfile?.email || '-'}</span>
                <span className="font-semibold text-primary-blue shrink-0">
                  {isAdmin ? 'Admin' : 'Staff'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-danger-red hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut size={15} />
              Keluar dari Sistem
            </button>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              {savingProfile ? 'Menyimpan...' : 'Perbarui Nama'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
