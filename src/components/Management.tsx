import React, { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  setDoc,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import { Staff, Driver, DutySchedule } from '../types';
import {
  Users,
  UserRound,
  CalendarDays,
  Plus,
  Trash2,
  Edit2,
  Phone,
  Clock,
  AlertTriangle,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

type SubTab = 'schedule' | 'drivers' | 'staff';

interface ManagementProps {
  isAdmin: boolean;
}

export default function Management({ isAdmin }: ManagementProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('schedule');
  const [staff, setStaff] = useState<Staff[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [schedules, setSchedules] = useState<DutySchedule[]>([]);

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    collectionName: 'staff' | 'drivers' | 'schedules';
    id: string;
    label: string;
  } | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const unsubStaff = onSnapshot(
      query(collection(db, 'staff'), orderBy('name'), limit(100)),
      (snap) => {
        setStaff(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as Staff)));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'staff');
      }
    );

    const unsubDrivers = onSnapshot(
      query(collection(db, 'drivers'), orderBy('name'), limit(100)),
      (snap) => {
        setDrivers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Driver)));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'drivers');
      }
    );

    const unsubSchedule = onSnapshot(
      query(collection(db, 'schedules'), orderBy('date', 'desc'), limit(100)),
      (snap) => {
        setSchedules(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DutySchedule)));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'schedules');
      }
    );

    return () => {
      unsubStaff();
      unsubDrivers();
      unsubSchedule();
    };
  }, []);

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setActionError('');
    try {
      await deleteDoc(doc(db, confirmDelete.collectionName, confirmDelete.id));
      setConfirmDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, confirmDelete.collectionName);
    }
  };

  const handleToggleDriverStatus = async (driver: Driver, nextStatus: Driver['status']) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'drivers', driver.id), { status: nextStatus });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drivers/${driver.id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
          <SubNavLink
            active={activeSubTab === 'schedule'}
            onClick={() => setActiveSubTab('schedule')}
            icon={<CalendarDays size={15} />}
            label="Jadwal Piket"
          />
          <SubNavLink
            active={activeSubTab === 'drivers'}
            onClick={() => setActiveSubTab('drivers')}
            icon={<UserRound size={15} />}
            label="Driver Valet"
          />
          {isAdmin && (
            <SubNavLink
              active={activeSubTab === 'staff'}
              onClick={() => setActiveSubTab('staff')}
              icon={<Users size={15} />}
              label="Petugas Sistem"
            />
          )}
        </div>

        {!isAdmin && (
          <p className="text-xs text-slate-500">
            Mode lihat — Hubungi Administrator untuk mengubah data tim & jadwal.
          </p>
        )}
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {actionError}
        </div>
      )}

      {activeSubTab === 'schedule' && (
        <ScheduleList
          schedules={schedules}
          staff={staff}
          drivers={drivers}
          isAdmin={isAdmin}
          onAdd={() => {
            setEditingItem(null);
            setShowModal(true);
          }}
          onEdit={(s) => {
            setEditingItem(s);
            setShowModal(true);
          }}
          onDelete={(s) =>
            setConfirmDelete({
              collectionName: 'schedules',
              id: s.id,
              label: `Jadwal ${s.shift} (${s.date})`,
            })
          }
        />
      )}

      {activeSubTab === 'drivers' && (
        <DriverList
          drivers={drivers}
          isAdmin={isAdmin}
          onAdd={() => {
            setEditingItem(null);
            setShowModal(true);
          }}
          onEdit={(d) => {
            setEditingItem(d);
            setShowModal(true);
          }}
          onDelete={(d) =>
            setConfirmDelete({
              collectionName: 'drivers',
              id: d.id,
              label: `Driver ${d.name}`,
            })
          }
          onQuickStatus={handleToggleDriverStatus}
        />
      )}

      {activeSubTab === 'staff' && isAdmin && (
        <StaffList
          staff={staff}
          onAdd={() => {
            setEditingItem(null);
            setShowModal(true);
          }}
          onEdit={(s) => {
            setEditingItem(s);
            setShowModal(true);
          }}
          onDelete={(s) => {
            if (s.uid === auth.currentUser?.uid) {
              setActionError('Anda tidak dapat menghapus akun yang sedang digunakan.');
              return;
            }
            setConfirmDelete({
              collectionName: 'staff',
              id: s.uid,
              label: `Petugas ${s.name}`,
            });
          }}
        />
      )}

      {showModal && isAdmin && (
        <ManagementModal
          type={activeSubTab}
          item={editingItem}
          staffList={staff}
          driverList={drivers}
          onClose={() => setShowModal(false)}
        />
      )}

      {/* Custom In-App Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setConfirmDelete(null)}
          />
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-sm w-full p-6 relative z-10 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-50 text-danger-red flex items-center justify-center shrink-0">
                <AlertTriangle size={18} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Hapus Data?</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Anda yakin ingin menghapus <span className="font-semibold text-slate-800">{confirmDelete.label}</span>? Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="px-4 py-2 rounded-lg bg-danger-red hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SubNavLink({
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
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
        active
          ? 'bg-primary-blue text-white'
          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function StaffList({
  staff,
  onAdd,
  onEdit,
  onDelete,
}: {
  staff: Staff[];
  onAdd: () => void;
  onEdit: (s: Staff) => void;
  onDelete: (s: Staff) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Petugas Sistem</h3>
          <p className="text-xs text-slate-500">Daftar akun admin dan petugas operasional</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="bg-primary-blue hover:bg-primary-hover text-white px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus size={15} /> Tambah Petugas
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Nama Petugas</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Email / ID</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Hak Akses</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staff.map((s) => (
              <tr key={s.uid} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-6 py-3.5 text-sm font-semibold text-slate-900">{s.name}</td>
                <td className="px-6 py-3.5 text-xs font-mono text-slate-500">
                  {s.email || '-'}
                </td>
                <td className="px-6 py-3.5">
                  <span
                    className={`text-xs font-semibold ${
                      s.role === 'admin' ? 'text-accent-gold' : 'text-primary-blue'
                    }`}
                  >
                    {s.role === 'admin' ? 'Administrator' : 'Petugas Operasional'}
                  </span>
                </td>
                <td className="px-6 py-3.5 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(s)}
                      className="p-2 text-slate-400 hover:text-primary-blue rounded-lg hover:bg-slate-100 cursor-pointer"
                      title="Edit petugas"
                    >
                      <Edit2 size={15} />
                    </button>
                    {s.uid !== auth.currentUser?.uid && (
                      <button
                        type="button"
                        onClick={() => onDelete(s)}
                        className="p-2 text-slate-400 hover:text-danger-red rounded-lg hover:bg-red-50 cursor-pointer"
                        title="Hapus petugas"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-xs text-slate-400">
                  Belum ada data petugas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DriverList({
  drivers,
  isAdmin,
  onAdd,
  onEdit,
  onDelete,
  onQuickStatus,
}: {
  drivers: Driver[];
  isAdmin: boolean;
  onAdd: () => void;
  onEdit: (d: Driver) => void;
  onDelete: (d: Driver) => void;
  onQuickStatus: (d: Driver, status: Driver['status']) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Driver Valet</h3>
          <p className="text-xs text-slate-500">Personel lapangan pengantar dan pengambil kendaraan</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onAdd}
            className="bg-primary-blue hover:bg-primary-hover text-white px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} /> Tambah Driver
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Nama Driver</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Nomor Kontak</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Status</th>
              {isAdmin && (
                <th className="px-6 py-3 text-xs font-semibold text-slate-600 text-right">Aksi</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {drivers.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-6 py-3.5 text-sm font-semibold text-slate-900">{d.name}</td>
                <td className="px-6 py-3.5 text-xs font-mono text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone size={13} className="text-slate-400" /> {d.phone}
                  </span>
                </td>
                <td className="px-6 py-3.5">
                  {isAdmin ? (
                    <select
                      value={d.status}
                      onChange={(e) => onQuickStatus(d, e.target.value as Driver['status'])}
                      className={`text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 outline-none cursor-pointer ${
                        d.status === 'available'
                          ? 'text-success-green'
                          : d.status === 'on-duty'
                            ? 'text-warning-amber'
                            : 'text-slate-500'
                      }`}
                    >
                      <option value="available">Siaga</option>
                      <option value="on-duty">Bertugas</option>
                      <option value="off">Libur / Off</option>
                    </select>
                  ) : (
                    <span
                      className={`text-xs font-semibold ${
                        d.status === 'available'
                          ? 'text-success-green'
                          : d.status === 'on-duty'
                            ? 'text-warning-amber'
                            : 'text-slate-500'
                      }`}
                    >
                      {d.status === 'available'
                        ? 'Siaga'
                        : d.status === 'on-duty'
                          ? 'Bertugas'
                          : 'Libur / Off'}
                    </span>
                  )}
                </td>
                {isAdmin && (
                  <td className="px-6 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(d)}
                        className="p-2 text-slate-400 hover:text-primary-blue rounded-lg hover:bg-slate-100 cursor-pointer"
                        title="Edit driver"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(d)}
                        className="p-2 text-slate-400 hover:text-danger-red rounded-lg hover:bg-red-50 cursor-pointer"
                        title="Hapus driver"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {drivers.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 4 : 3} className="px-6 py-12 text-center text-xs text-slate-400">
                  Belum ada data driver valet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ScheduleList({
  schedules,
  staff,
  drivers,
  isAdmin,
  onAdd,
  onEdit,
  onDelete,
}: {
  schedules: DutySchedule[];
  staff: Staff[];
  drivers: Driver[];
  isAdmin: boolean;
  onAdd: () => void;
  onEdit: (s: DutySchedule) => void;
  onDelete: (s: DutySchedule) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Jadwal Piket Operasional</h3>
          <p className="text-xs text-slate-500">Pembagian shift petugas administrasi dan driver valet</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onAdd}
            className="bg-primary-blue hover:bg-primary-hover text-white px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} /> Buat Jadwal
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Tanggal</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Shift</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Petugas & Driver</th>
              <th className="px-6 py-3 text-xs font-semibold text-slate-600">Catatan</th>
              {isAdmin && (
                <th className="px-6 py-3 text-xs font-semibold text-slate-600 text-right">Aksi</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {schedules.map((s) => {
              const staffNames = s.staffIds
                .map((id) => staff.find((st) => st.uid === id)?.name)
                .filter(Boolean)
                .join(', ');
              const driverNames = s.driverIds
                .map((id) => drivers.find((dr) => dr.id === id)?.name)
                .filter(Boolean)
                .join(', ');
              const parsedDate = new Date(`${s.date}T00:00:00`);

              return (
                <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-3.5 text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {!isNaN(parsedDate.getTime())
                      ? format(parsedDate, 'dd MMMM yyyy', { locale: idLocale })
                      : s.date}
                  </td>
                  <td className="px-6 py-3.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-blue">
                      <Clock size={13} /> {s.shift}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-xs space-y-0.5">
                    <p className="text-slate-600">
                      Admin: <span className="font-semibold text-slate-900">{staffNames || '-'}</span>
                    </p>
                    <p className="text-slate-600">
                      Driver: <span className="font-semibold text-accent-gold">{driverNames || '-'}</span>
                    </p>
                  </td>
                  <td className="px-6 py-3.5 text-xs text-slate-500 max-w-xs truncate">
                    {s.note || '-'}
                  </td>
                  {isAdmin && (
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(s)}
                          className="p-2 text-slate-400 hover:text-primary-blue rounded-lg hover:bg-slate-100 cursor-pointer"
                          title="Edit jadwal"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(s)}
                          className="p-2 text-slate-400 hover:text-danger-red rounded-lg hover:bg-red-50 cursor-pointer"
                          title="Hapus jadwal"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
            {schedules.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 5 : 4} className="px-6 py-12 text-center text-xs text-slate-400">
                  Belum ada jadwal piket terdaftar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ManagementModal({
  type,
  item,
  staffList,
  driverList,
  onClose,
}: {
  type: SubTab;
  item: any;
  staffList: Staff[];
  driverList: Driver[];
  onClose: () => void;
}) {
  const [formData, setFormData] = useState<any>(() =>
    item
      ? { ...item }
      : {
          name: '',
          phone: '',
          status: 'available',
          date: format(new Date(), 'yyyy-MM-dd'),
          shift: 'Pagi',
          staffIds: [],
          driverIds: [],
          note: '',
          role: 'staff',
          username: '',
          password: '',
        }
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      if (type === 'staff') {
        if (item) {
          await updateDoc(doc(db, 'staff', item.uid), {
            name: formData.name.trim(),
            role: formData.role,
          });
        } else {
          if (!formData.username?.trim() || !formData.password || formData.password.length < 6) {
            throw new Error('Username dan kata sandi (minimal 6 karakter) wajib diisi.');
          }
          const rawUser = formData.username.trim();
          const email = rawUser.includes('@') ? rawUser : `${rawUser.toLowerCase()}@valet.local`;

          const { initializeApp, deleteApp } = await import('firebase/app');
          const { getAuth, createUserWithEmailAndPassword, signOut } = await import('firebase/auth');

          const secondaryApp = initializeApp(db.app.options, `Secondary-${Date.now()}`);
          const secondaryAuth = getAuth(secondaryApp);
          try {
            const cred = await createUserWithEmailAndPassword(
              secondaryAuth,
              email,
              formData.password
            );
            await setDoc(doc(db, 'staff', cred.user.uid), {
              uid: cred.user.uid,
              name: formData.name.trim(),
              role: formData.role,
              email,
            });
            await signOut(secondaryAuth);
          } finally {
            await deleteApp(secondaryApp);
          }
        }
      } else if (type === 'drivers') {
        const payload = {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          status: formData.status,
        };
        if (item) {
          await updateDoc(doc(db, 'drivers', item.id), payload);
        } else {
          await addDoc(collection(db, 'drivers'), payload);
        }
      } else if (type === 'schedule') {
        if (!formData.staffIds?.length) {
          throw new Error('Pilih minimal satu petugas admin.');
        }
        if (!formData.driverIds?.length) {
          throw new Error('Pilih minimal satu driver valet.');
        }
        const payload = {
          date: formData.date,
          shift: formData.shift,
          staffIds: formData.staffIds,
          driverIds: formData.driverIds,
          note: (formData.note || '').trim(),
        };
        if (item) {
          await updateDoc(doc(db, 'schedules', item.id), payload);
        } else {
          await addDoc(collection(db, 'schedules'), payload);
        }
      }
      onClose();
    } catch (err: any) {
      if (err.code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Pembuatan akun email/sandi belum diaktifkan di Firebase Console. Petugas baru dapat langsung masuk menggunakan tombol Akun Google.'
        );
      } else if (err.code === 'auth/email-already-in-use') {
        setErrorMsg('Username atau email sudah terdaftar.');
      } else if (err.code === 'auth/weak-password') {
        setErrorMsg('Kata sandi minimal 6 karakter.');
      } else {
        setErrorMsg(err.message || 'Gagal menyimpan data.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {item ? 'Edit' : 'Tambah'}{' '}
            {type === 'staff' ? 'Petugas' : type === 'drivers' ? 'Driver Valet' : 'Jadwal Piket'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 bg-red-50 rounded-xl border border-red-200 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {type === 'staff' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  required
                  type="text"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Contoh: Ahmad Hidayat"
                />
              </div>

              {!item ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      ID / Email Petugas
                    </label>
                    <input
                      required
                      type="text"
                      value={formData.username || ''}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                      placeholder="Contoh: ahmad"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kata Sandi
                    </label>
                    <input
                      required
                      type="password"
                      value={formData.password || ''}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                      placeholder="Minimal 6 karakter"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Terdaftar
                  </label>
                  <p className="bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-xs font-mono text-slate-500">
                    {item.email || '-'}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Peran Akses
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="staff">Petugas Operasional</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
            </>
          )}

          {type === 'drivers' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  required
                  type="text"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Contoh: Budi Santoso"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nomor HP / WhatsApp
                </label>
                <input
                  required
                  type="tel"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Contoh: 081234567890"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Status Bertugas
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                >
                  <option value="available">Siaga (Tersedia)</option>
                  <option value="on-duty">Sedang Bertugas</option>
                  <option value="off">Libur / Off</option>
                </select>
              </div>
            </>
          )}

          {type === 'schedule' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal Piket
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3 py-2.5 text-xs font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Shift
                  </label>
                  <select
                    value={formData.shift}
                    onChange={(e) => setFormData({ ...formData, shift: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3 py-2.5 text-xs font-semibold outline-none"
                  >
                    <option value="Pagi">Pagi (07:30 - 14:00)</option>
                    <option value="Siang">Siang (14:00 - 20:00)</option>
                    <option value="Malam">Malam (20:00 - 23:00)</option>
                    <option value="Full Day">Full Day</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Petugas Admin Piket
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-28 overflow-y-auto p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  {staffList.map((s) => (
                    <label
                      key={s.uid}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={formData.staffIds.includes(s.uid)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...formData.staffIds, s.uid]
                            : formData.staffIds.filter((id: string) => id !== s.uid);
                          setFormData({ ...formData, staffIds: next });
                        }}
                        className="rounded text-primary-blue"
                      />
                      <span className="truncate">{s.name}</span>
                    </label>
                  ))}
                  {staffList.length === 0 && (
                    <p className="col-span-2 text-xs text-slate-400">Belum ada data petugas.</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Driver Piket
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-28 overflow-y-auto p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  {driverList.map((d) => (
                    <label
                      key={d.id}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={formData.driverIds.includes(d.id)}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...formData.driverIds, d.id]
                            : formData.driverIds.filter((id: string) => id !== d.id);
                          setFormData({ ...formData, driverIds: next });
                        }}
                        className="rounded text-primary-blue"
                      />
                      <span className="truncate">{d.name}</span>
                    </label>
                  ))}
                  {driverList.length === 0 && (
                    <p className="col-span-2 text-xs text-slate-400">Belum ada data driver.</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan Shift (Opsional)
                </label>
                <input
                  type="text"
                  value={formData.note || ''}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  placeholder="Contoh: Acara pelantikan di aula"
                />
              </div>
            </>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              disabled={isSubmitting}
              type="submit"
              className="bg-primary-blue hover:bg-primary-hover disabled:opacity-50 text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
