/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  getDoc,
  setDoc,
  orderBy,
  limit,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { Vehicle, Staff, SystemConfig, Driver, DutySchedule, AppTab } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  LayoutDashboard,
  PlusCircle,
  ScanQrCode,
  FileBarChart2,
  LogOut,
  Users,
  Settings,
  Car,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

import Dashboard from './components/Dashboard';
import CheckIn from './components/CheckIn';
import CheckOut from './components/CheckOut';
import Reports from './components/Reports';
import SettingsView from './components/SettingsView';
import Management from './components/Management';

function getInitials(name?: string | null): string {
  if (!name) return 'VP';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<Staff | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [activeVehicles, setActiveVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [todaySchedules, setTodaySchedules] = useState<DutySchedule[]>([]);
  const [config, setConfig] = useState<SystemConfig>({
    totalSlots: 5,
    locationName: 'Kanwil Kemenkum Kalsel',
    ticketFooter: 'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.',
  });

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [preselectedSlot, setPreselectedSlot] = useState<number | null>(null);
  const [preselectedVehicle, setPreselectedVehicle] = useState<Vehicle | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Auth UI State
  const [showLegacyLogin, setShowLegacyLogin] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  const isAdmin =
    staffProfile?.role === 'admin' ||
    (user?.email === 'daily.prolusi@gmail.com' && user?.emailVerified) ||
    user?.email === 'admin@valet.local';

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const staffPath = `staff/${currentUser.uid}`;
        try {
          const staffRef = doc(db, 'staff', currentUser.uid);
          const staffSnap = await getDoc(staffRef);

          const isDefaultAdmin =
            (currentUser.email === 'daily.prolusi@gmail.com' && currentUser.emailVerified) ||
            currentUser.email === 'admin@valet.local';

          if (staffSnap.exists()) {
            const existing = staffSnap.data() as Staff;
            if (isDefaultAdmin && existing.role !== 'admin') {
              const upgraded: Staff = { ...existing, role: 'admin' };
              await setDoc(staffRef, upgraded);
              setStaffProfile(upgraded);
            } else {
              setStaffProfile(existing);
            }
          } else {
            const newProfile: Staff = {
              uid: currentUser.uid,
              name:
                currentUser.displayName ||
                (currentUser.email === 'admin@valet.local'
                  ? 'Super Admin'
                  : currentUser.email?.split('@')[0]) ||
                'Petugas Valet',
              role: isDefaultAdmin ? 'admin' : 'staff',
              email: currentUser.email || '',
            };
            await setDoc(staffRef, newProfile);
            setStaffProfile(newProfile);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, staffPath);
        }
      } else {
        setStaffProfile(null);
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Firestore Real-time Operational Listeners
  useEffect(() => {
    if (!user || !isAuthReady) return;

    const vQuery = query(
      collection(db, 'vehicles'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsubVehicles = onSnapshot(
      vQuery,
      (snap) => {
        const data = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Vehicle))
          .sort((a, b) => a.slot - b.slot);
        setActiveVehicles(data);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'vehicles');
      }
    );

    const dQuery = query(collection(db, 'drivers'), orderBy('name'), limit(50));
    const unsubDrivers = onSnapshot(
      dQuery,
      (snap) => {
        setDrivers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Driver)));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'drivers');
      }
    );

    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const sQuery = query(
      collection(db, 'schedules'),
      where('date', '==', todayStr),
      limit(20)
    );
    const unsubSchedules = onSnapshot(
      sQuery,
      (snap) => {
        setTodaySchedules(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DutySchedule)));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'schedules');
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, 'config', 'general'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SystemConfig;
          setConfig({
            totalSlots: data.totalSlots || 5,
            locationName: data.locationName || 'Kanwil Kemenkum Kalsel',
            ticketFooter:
              data.ticketFooter ||
              'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.',
          });
        } else if (isAdmin) {
          setDoc(doc(db, 'config', 'general'), {
            totalSlots: 5,
            locationName: 'Kanwil Kemenkum Kalsel',
            ticketFooter:
              'Simpan tiket ini untuk pengambilan kendaraan. Layanan valet bebas biaya.',
          }).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'config/general'));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'config/general');
      }
    );

    return () => {
      unsubVehicles();
      unsubDrivers();
      unsubSchedules();
      unsubConfig();
    };
  }, [user, isAuthReady, isAdmin]);

  const handleGoogleLogin = async () => {
    setAuthError('');
    setIsLoggingIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      if (error?.code === 'auth/popup-closed-by-user') {
        setAuthError('Proses masuk dibatalkan.');
      } else if (error?.code === 'auth/popup-blocked') {
        setAuthError('Pop-up diblokir oleh browser. Izinkan pop-up untuk melanjutkan.');
      } else {
        setAuthError('Gagal masuk dengan Google. Silakan coba lagi.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLegacyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoggingIn(true);

    try {
      const trimmed = username.trim();
      const email = trimmed.includes('@') ? trimmed : `${trimmed.toLowerCase()}@valet.local`;
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      if (error.code === 'auth/operation-not-allowed') {
        setAuthError(
          'Login ID/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method → Email/Password). Gunakan Masuk dengan Akun Google, atau aktifkan provider Email/Password terlebih dahulu.'
        );
      } else if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        setAuthError('Username atau password tidak sesuai.');
      } else if (error.code === 'auth/wrong-password') {
        setAuthError('Password salah.');
      } else if (error.code === 'auth/email-already-in-use') {
        setAuthError('Username sudah terdaftar.');
      } else if (error.code === 'auth/weak-password') {
        setAuthError('Password minimal 6 karakter.');
      } else {
        setAuthError('Gagal masuk. Periksa kembali data Anda.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setMobileDrawerOpen(false);
    signOut(auth);
  };

  const navigateToTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileDrawerOpen(false);
    if (tab !== 'checkin') setPreselectedSlot(null);
    if (tab !== 'checkout') setPreselectedVehicle(null);
  };

  const handleQuickCheckInSlot = (slotNum: number) => {
    setPreselectedSlot(slotNum);
    setActiveTab('checkin');
  };

  const handleQuickCheckOutVehicle = (vehicle: Vehicle) => {
    setPreselectedVehicle(vehicle);
    setActiveTab('checkout');
  };

  const pageMeta: Record<AppTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Ringkasan Operasional',
      subtitle: format(new Date(), "EEEE, dd MMMM yyyy", { locale: idLocale }),
    },
    checkin: {
      title: 'Terima Kendaraan',
      subtitle: 'Pencatatan tamu masuk, penentuan slot, dan cetak tiket QR',
    },
    checkout: {
      title: 'Pengambilan Kendaraan',
      subtitle: 'Pindai tiket QR atau cari plat nomor untuk serah terima',
    },
    reports: {
      title: 'Riwayat & Laporan',
      subtitle: 'Analisis lalu lintas kendaraan, durasi parkir, dan ekspor data',
    },
    management: {
      title: 'Tim & Jadwal Piket',
      subtitle: isAdmin
        ? 'Kelola petugas operasional, driver valet, dan penugasan shift'
        : 'Daftar driver valet dan jadwal piket operasional',
    },
    settings: {
      title: 'Pengaturan Sistem',
      subtitle: 'Kapasitas slot parkir, identitas tiket, dan preferensi akun',
    },
  };

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-light">
        <div className="flex flex-col items-center gap-3 text-primary-blue">
          <div className="w-10 h-10 border-3 border-primary-blue/20 border-t-primary-blue rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-600">Memuat sistem valet...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary-blue p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
          <div className="px-8 pt-10 pb-8 border-b border-slate-100 text-center">
            <div className="w-14 h-14 bg-primary-blue rounded-xl flex items-center justify-center mx-auto mb-5 text-white shadow-sm">
              <Car size={28} />
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Valet Parking Digital
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Kanwil Kementerian Hukum Kalimantan Selatan
            </p>
          </div>

          <div className="p-8 space-y-5">
            {authError && (
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoggingIn}
              className="w-full flex items-center justify-center gap-3 bg-primary-blue hover:bg-primary-hover text-white py-3.5 px-5 rounded-xl font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {isLoggingIn ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}
            </button>

            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowLegacyLogin(!showLegacyLogin);
                  setAuthError('');
                }}
                className="w-full flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-800 py-2 transition-colors cursor-pointer"
              >
                <KeyRound size={14} />
                {showLegacyLogin ? 'Tutup login ID petugas' : 'Masuk menggunakan ID Petugas'}
              </button>

              {showLegacyLogin && (
                <form onSubmit={handleLegacyLogin} className="mt-4 space-y-4">
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <span className="text-slate-600">
                      ID Super Admin: <strong className="font-mono text-slate-900">admin</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setUsername('admin');
                        setIsRegistering(true);
                        setAuthError('');
                      }}
                      className="text-primary-blue font-semibold hover:underline cursor-pointer"
                    >
                      Aktivasi Super Admin
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      ID Petugas / Email
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-lg px-3.5 py-2.5 text-sm outline-none transition-colors"
                      placeholder="Contoh: admin atau petugas01"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {isRegistering ? 'Buat Kata Sandi Baru' : 'Kata Sandi'}
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-lg px-3.5 py-2.5 text-sm outline-none transition-colors"
                      placeholder="Minimal 6 karakter"
                      required
                    />
                  </div>
                  <button
                    disabled={isLoggingIn}
                    type="submit"
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-lg font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isLoggingIn
                      ? 'Memproses...'
                      : isRegistering
                        ? username.trim().toLowerCase() === 'admin'
                          ? 'Daftarkan Super Admin'
                          : 'Daftarkan Petugas'
                        : 'Masuk'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRegistering(!isRegistering)}
                    className="w-full text-center text-xs text-slate-500 hover:text-slate-800 py-1 cursor-pointer"
                  >
                    {isRegistering
                      ? 'Sudah memiliki akun? Masuk di sini'
                      : 'Belum memiliki akun? Daftar baru'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-400">
              Sistem Operasional Parkir Valet · Kanwil Kemenkum Kalsel
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-bg-light text-text-dark flex flex-col md:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-64 shrink-0 bg-primary-blue text-white sticky top-0 h-screen print:hidden">
          <div className="px-6 py-6 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-accent-gold/20 border border-accent-gold/40 flex items-center justify-center text-accent-gold shrink-0">
                <Car size={18} />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold tracking-wide text-white truncate">
                  Valet Parking
                </h1>
                <p className="text-xs text-white/65 truncate">
                  {config.locationName || 'Kanwil Kemenkum Kalsel'}
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
            <div>
              <p className="px-3 mb-2 text-[11px] font-semibold text-white/45 tracking-wider uppercase">
                Operasional
              </p>
              <div className="space-y-1">
                <SidebarLink
                  active={activeTab === 'dashboard'}
                  onClick={() => navigateToTab('dashboard')}
                  icon={<LayoutDashboard size={17} />}
                  label="Ringkasan"
                  badge={activeVehicles.length > 0 ? `${activeVehicles.length}` : undefined}
                />
                <SidebarLink
                  active={activeTab === 'checkin'}
                  onClick={() => navigateToTab('checkin')}
                  icon={<PlusCircle size={17} />}
                  label="Terima Kendaraan"
                />
                <SidebarLink
                  active={activeTab === 'checkout'}
                  onClick={() => navigateToTab('checkout')}
                  icon={<ScanQrCode size={17} />}
                  label="Pengambilan"
                />
              </div>
            </div>

            <div>
              <p className="px-3 mb-2 text-[11px] font-semibold text-white/45 tracking-wider uppercase">
                Analitik
              </p>
              <div className="space-y-1">
                <SidebarLink
                  active={activeTab === 'reports'}
                  onClick={() => navigateToTab('reports')}
                  icon={<FileBarChart2 size={17} />}
                  label="Riwayat & Laporan"
                />
              </div>
            </div>

            <div>
              <p className="px-3 mb-2 text-[11px] font-semibold text-white/45 tracking-wider uppercase">
                Administrasi
              </p>
              <div className="space-y-1">
                <SidebarLink
                  active={activeTab === 'management'}
                  onClick={() => navigateToTab('management')}
                  icon={<Users size={17} />}
                  label="Tim & Jadwal"
                />
                <SidebarLink
                  active={activeTab === 'settings'}
                  onClick={() => navigateToTab('settings')}
                  icon={<Settings size={17} />}
                  label="Pengaturan"
                />
              </div>
            </div>
          </nav>

          {/* User Profile Footer */}
          <div className="p-4 border-t border-white/10 bg-black/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center overflow-hidden border border-white/15 shrink-0 text-xs font-bold text-white">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={staffProfile?.name || 'Petugas'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span>{getInitials(staffProfile?.name || user.email)}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {staffProfile?.name || 'Petugas'}
                </p>
                <p className="text-[11px] text-accent-gold flex items-center gap-1 font-medium">
                  <ShieldCheck size={11} />
                  {isAdmin ? 'Administrator' : 'Petugas Operasional'}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Keluar dari sistem"
                aria-label="Keluar"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-primary-blue text-white sticky top-0 z-40 border-b border-white/10 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-accent-gold/20 border border-accent-gold/40 flex items-center justify-center text-accent-gold shrink-0">
              <Car size={16} />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm text-white block truncate">Valet Parking</span>
              <span className="text-[11px] text-white/70 block truncate">
                {config.locationName || 'Kanwil Kemenkum Kalsel'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Buka menu"
          >
            <Menu size={20} />
          </button>
        </header>

        {/* Mobile Slide-Over Menu */}
        {mobileDrawerOpen && (
          <div className="md:hidden fixed inset-0 z-50 flex justify-end print:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl z-10">
              <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-primary-blue text-white">
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{staffProfile?.name || 'Petugas'}</p>
                  <p className="text-xs text-accent-gold font-medium">
                    {isAdmin ? 'Administrator' : 'Petugas Operasional'}
                  </p>
                </div>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-white/70 hover:text-white"
                  aria-label="Tutup menu"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 p-3 space-y-1 overflow-y-auto">
                <DrawerItem
                  active={activeTab === 'dashboard'}
                  onClick={() => navigateToTab('dashboard')}
                  icon={<LayoutDashboard size={18} />}
                  label="Ringkasan"
                />
                <DrawerItem
                  active={activeTab === 'checkin'}
                  onClick={() => navigateToTab('checkin')}
                  icon={<PlusCircle size={18} />}
                  label="Terima Kendaraan"
                />
                <DrawerItem
                  active={activeTab === 'checkout'}
                  onClick={() => navigateToTab('checkout')}
                  icon={<ScanQrCode size={18} />}
                  label="Pengambilan"
                />
                <DrawerItem
                  active={activeTab === 'reports'}
                  onClick={() => navigateToTab('reports')}
                  icon={<FileBarChart2 size={18} />}
                  label="Riwayat & Laporan"
                />
                <DrawerItem
                  active={activeTab === 'management'}
                  onClick={() => navigateToTab('management')}
                  icon={<Users size={18} />}
                  label="Tim & Jadwal"
                />
                <DrawerItem
                  active={activeTab === 'settings'}
                  onClick={() => navigateToTab('settings')}
                  icon={<Settings size={18} />}
                  label="Pengaturan"
                />
              </div>
              <div className="p-4 border-t border-slate-200">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-50 text-red-700 font-semibold text-sm hover:bg-red-100 transition-colors"
                >
                  <LogOut size={16} />
                  Keluar Akun
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 flex flex-col pb-20 md:pb-0">
          {/* Top Bar */}
          <div className="bg-white border-b border-slate-200 px-5 md:px-8 py-4 flex items-center justify-between gap-4 print:hidden">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium mb-0.5">
                <span>Valet System</span>
                <ChevronRight size={12} />
                <span className="text-slate-600">{pageMeta[activeTab].title}</span>
              </div>
              <h2 className="text-lg md:text-xl font-bold text-slate-900 truncate">
                {pageMeta[activeTab].title}
              </h2>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                {pageMeta[activeTab].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {activeTab !== 'checkout' && (
                <button
                  onClick={() => navigateToTab('checkout')}
                  className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ScanQrCode size={15} />
                  Proses Keluar
                </button>
              )}
              {activeTab !== 'checkin' && (
                <button
                  onClick={() => navigateToTab('checkin')}
                  className="inline-flex items-center gap-2 bg-primary-blue hover:bg-primary-hover text-white px-4 py-2 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlusCircle size={15} />
                  Terima Kendaraan
                </button>
              )}
            </div>
          </div>

          {/* Page Content */}
          <div className="flex-1 p-5 md:p-8 max-w-7xl w-full mx-auto">
            {activeTab === 'dashboard' && (
              <Dashboard
                activeVehicles={activeVehicles}
                totalSlots={config.totalSlots}
                drivers={drivers}
                todaySchedules={todaySchedules}
                onQuickCheckIn={handleQuickCheckInSlot}
                onQuickCheckOut={handleQuickCheckOutVehicle}
              />
            )}
            {activeTab === 'checkin' && (
              <CheckIn
                activeVehicles={activeVehicles}
                totalSlots={config.totalSlots}
                staff={staffProfile}
                drivers={drivers}
                config={config}
                initialSlot={preselectedSlot}
                onSuccessDone={() => navigateToTab('dashboard')}
              />
            )}
            {activeTab === 'checkout' && (
              <CheckOut
                activeVehicles={activeVehicles}
                staff={staffProfile}
                initialVehicle={preselectedVehicle}
                onClearInitial={() => setPreselectedVehicle(null)}
              />
            )}
            {activeTab === 'reports' && <Reports />}
            {activeTab === 'management' && <Management isAdmin={isAdmin} />}
            {activeTab === 'settings' && (
              <SettingsView
                config={config}
                activeSlotCount={activeVehicles.length}
                highestOccupiedSlot={activeVehicles.reduce((max, v) => Math.max(max, v.slot), 0)}
                isAdmin={isAdmin}
                staffProfile={staffProfile}
                onProfileUpdated={(updated) => setStaffProfile(updated)}
                onLogout={handleLogout}
              />
            )}
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex items-center justify-around px-2 py-1.5 z-40 print:hidden">
          <MobileTabButton
            active={activeTab === 'dashboard'}
            onClick={() => navigateToTab('dashboard')}
            icon={<LayoutDashboard size={18} />}
            label="Ringkasan"
          />
          <MobileTabButton
            active={activeTab === 'checkin'}
            onClick={() => navigateToTab('checkin')}
            icon={<PlusCircle size={18} />}
            label="Masuk"
          />
          <MobileTabButton
            active={activeTab === 'checkout'}
            onClick={() => navigateToTab('checkout')}
            icon={<ScanQrCode size={18} />}
            label="Keluar"
          />
          <MobileTabButton
            active={activeTab === 'reports'}
            onClick={() => navigateToTab('reports')}
            icon={<FileBarChart2 size={18} />}
            label="Laporan"
          />
          <MobileTabButton
            active={activeTab === 'management' || activeTab === 'settings'}
            onClick={() => setMobileDrawerOpen(true)}
            icon={<Menu size={18} />}
            label="Lainnya"
          />
        </nav>
      </div>
    </ErrorBoundary>
  );
}

function SidebarLink({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-white/15 text-white font-semibold'
          : 'text-white/70 hover:text-white hover:bg-white/8'
      }`}
    >
      <span className="flex items-center gap-3 min-w-0">
        <span className={active ? 'text-accent-gold' : 'text-white/60'}>{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      {badge && (
        <span className="text-xs font-mono tabular-nums text-accent-gold font-semibold">
          {badge}
        </span>
      )}
    </button>
  );
}

function DrawerItem({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
        active
          ? 'bg-primary-blue/10 text-primary-blue font-semibold'
          : 'text-slate-600 hover:bg-slate-50'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function MobileTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-lg min-w-[56px] transition-colors ${
        active ? 'text-primary-blue font-semibold' : 'text-slate-400'
      }`}
    >
      {icon}
      <span className="text-[11px] leading-tight whitespace-nowrap">{label}</span>
    </button>
  );
}
