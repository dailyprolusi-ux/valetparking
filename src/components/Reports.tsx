import React, { useState, useEffect, useMemo } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { Vehicle } from '../types';
import {
  Download,
  Calendar,
  TrendingUp,
  Activity,
  Printer,
  Search,
  FileSpreadsheet,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  format,
  startOfDay,
  endOfDay,
  isWithinInterval,
  subDays,
  eachDayOfInterval,
  differenceInMinutes,
} from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

function formatDurationMinutes(mins: number): string {
  if (mins <= 0) return '0 mnt';
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h === 0) return `${m} mnt`;
  return `${h}j ${m}m`;
}

export default function Reports() {
  const [history, setHistory] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 6), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'vehicles'), orderBy('checkInTime', 'desc'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Vehicle));
        setHistory(data);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'vehicles');
      }
    );
    return () => unsub();
  }, []);

  const filteredData = useMemo(() => {
    const start = startOfDay(new Date(startDate));
    const end = endOfDay(new Date(endDate));
    const q = searchQuery.trim().toLowerCase();

    return history.filter((v) => {
      const checkIn = new Date(v.checkInTime);
      const inDate =
        !isNaN(start.getTime()) && !isNaN(end.getTime())
          ? isWithinInterval(checkIn, { start, end })
          : true;
      if (!inDate) return false;

      if (statusFilter !== 'all' && v.status !== statusFilter) return false;

      if (q) {
        return (
          v.plateNumber.toLowerCase().includes(q) ||
          v.ownerName.toLowerCase().includes(q) ||
          (v.brand || '').toLowerCase().includes(q) ||
          (v.driverName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [history, startDate, endDate, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const activeCount = filteredData.filter((v) => v.status === 'active').length;
    const completedItems = filteredData.filter((v) => v.status === 'completed' && v.checkOutTime);
    const totalMins = completedItems.reduce((acc, v) => {
      return acc + Math.max(0, differenceInMinutes(new Date(v.checkOutTime!), new Date(v.checkInTime)));
    }, 0);
    const avgMins = completedItems.length > 0 ? totalMins / completedItems.length : 0;

    return {
      total: filteredData.length,
      active: activeCount,
      completed: filteredData.length - activeCount,
      avgDuration: formatDurationMinutes(avgMins),
    };
  }, [filteredData]);

  const chartData = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return [];

    const days = eachDayOfInterval({ start, end }).slice(-14);
    return days.map((day) => {
      const key = format(day, 'yyyy-MM-dd');
      const count = filteredData.filter(
        (v) => format(new Date(v.checkInTime), 'yyyy-MM-dd') === key
      ).length;
      return {
        name: format(day, 'dd/MM'),
        total: count,
      };
    });
  }, [filteredData, startDate, endDate]);

  const statusData = [
    { name: 'Aktif', value: stats.active },
    { name: 'Selesai', value: stats.completed },
  ];

  const COLORS = ['#0B2E59', '#B68D40'];

  const handleExportCsv = () => {
    const headers = [
      'Kode Tiket',
      'Plat Nomor',
      'Pemilik',
      'Kendaraan',
      'Slot',
      'Masuk',
      'Keluar',
      'Durasi',
      'Status',
      'Petugas',
      'Driver',
    ];

    const rows = filteredData.map((v) => {
      const duration = v.checkOutTime
        ? formatDurationMinutes(differenceInMinutes(new Date(v.checkOutTime), new Date(v.checkInTime)))
        : 'Masih parkir';
      return [
        `#${v.id.slice(-6).toUpperCase()}`,
        v.plateNumber,
        v.ownerName,
        v.brand || '-',
        v.slot,
        format(new Date(v.checkInTime), 'yyyy-MM-dd HH:mm'),
        v.checkOutTime ? format(new Date(v.checkOutTime), 'yyyy-MM-dd HH:mm') : '-',
        duration,
        v.status === 'active' ? 'Parkir' : 'Selesai',
        v.staffName || '-',
        v.driverName || '-',
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-valet-${startDate}-sd-${endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Filter & Export Bar */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg">
            <Calendar size={14} className="text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs font-semibold bg-transparent outline-none text-slate-800 font-mono"
            />
          </div>
          <span className="text-xs text-slate-400 font-medium">s/d</span>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs font-semibold bg-transparent outline-none text-slate-800 font-mono"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'active', 'completed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'all' ? 'Semua' : status === 'active' ? 'Aktif' : 'Selesai'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredData.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet size={15} />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 bg-primary-blue hover:bg-primary-hover text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer size={15} />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Total Kendaraan</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Sedang Parkir</p>
          <p className="text-2xl font-bold text-primary-blue mt-1 font-mono tabular-nums">
            {stats.active}
          </p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Selesai Keluar</p>
          <p className="text-2xl font-bold text-success-green mt-1 font-mono tabular-nums">
            {stats.completed}
          </p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Rata-rata Durasi</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
            {stats.avgDuration}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200">
          <h3 className="text-xs font-bold text-slate-700 mb-6 flex items-center gap-2">
            <TrendingUp size={15} className="text-primary-blue" />
            Volume Kendaraan Harian
          </h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fontWeight: 600, fill: '#64748B' }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fontWeight: 600, fill: '#64748B' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(11, 46, 89, 0.04)' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    boxShadow: 'none',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                />
                <Bar dataKey="total" name="Kendaraan" fill="#0B2E59" radius={[4, 4, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col">
          <h3 className="text-xs font-bold text-slate-700 mb-4 flex items-center gap-2">
            <Activity size={15} className="text-accent-gold" />
            Komposisi Status
          </h3>
          <div className="h-44 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={74}
                  paddingAngle={6}
                  dataKey="value"
                >
                  {statusData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg text-center">
              <p className="text-xs text-slate-500">Aktif</p>
              <p className="text-lg font-mono font-bold text-primary-blue tabular-nums">
                {stats.active}
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg text-center">
              <p className="text-xs text-slate-500">Selesai</p>
              <p className="text-lg font-mono font-bold text-accent-gold tabular-nums">
                {stats.completed}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Riwayat Layanan Valet</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {filteredData.length} catatan pada periode {format(new Date(startDate), 'dd MMM yyyy', { locale: idLocale })} –{' '}
              {format(new Date(endDate), 'dd MMM yyyy', { locale: idLocale })}
            </p>
          </div>

          <div className="relative w-full sm:w-64 print:hidden">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter plat, pemilik, driver..."
              className="w-full bg-slate-50 border border-slate-200 focus:border-primary-blue focus:bg-white rounded-lg py-2 pl-9 pr-3 text-xs outline-none transition-colors"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-5 py-3 text-xs font-semibold text-slate-600">Plat Nomor</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-600">Pemilik & Unit</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-600 text-center">Slot</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-600">Masuk</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-600">Keluar</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-600">Durasi</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-600">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-400">
                    Memuat data riwayat...
                  </td>
                </tr>
              )}

              {!loading &&
                filteredData.map((v) => {
                  const durationStr = v.checkOutTime
                    ? formatDurationMinutes(
                        differenceInMinutes(new Date(v.checkOutTime), new Date(v.checkInTime))
                      )
                    : 'Berjalan';

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 align-middle">
                        <span className="font-mono font-bold text-primary-blue text-sm">
                          {v.plateNumber}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <p className="font-semibold text-slate-900 text-sm">{v.ownerName}</p>
                        <p className="text-xs text-slate-500">
                          {v.brand || '-'}
                          {v.driverName ? ` · Driver: ${v.driverName}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 align-middle text-center">
                        <span className="inline-flex w-7 h-7 rounded-md bg-slate-100 border border-slate-200 items-center justify-center font-mono font-bold text-xs text-slate-800 tabular-nums">
                          {v.slot.toString().padStart(2, '0')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <p className="font-mono font-semibold text-xs text-slate-800 tabular-nums">
                          {format(new Date(v.checkInTime), 'HH:mm')}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                          {format(new Date(v.checkInTime), 'dd/MM/yy')}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        {v.checkOutTime ? (
                          <div>
                            <p className="font-mono font-semibold text-xs text-slate-800 tabular-nums">
                              {format(new Date(v.checkOutTime), 'HH:mm')}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                              {format(new Date(v.checkOutTime), 'dd/MM/yy')}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <span className="text-xs font-mono text-slate-700 tabular-nums">
                          {durationStr}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <span
                          className={`text-xs font-semibold ${
                            v.status === 'active' ? 'text-success-green' : 'text-slate-500'
                          }`}
                        >
                          {v.status === 'active' ? 'Sedang Parkir' : 'Selesai'}
                        </span>
                      </td>
                    </tr>
                  );
                })}

              {!loading && filteredData.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-xs text-slate-400">
                    Tidak ada riwayat kendaraan untuk filter dan periode yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <style>{`
        @media print {
          nav, aside, header { display: none !important; }
          main { padding: 0 !important; }
        }
      `}</style>
    </div>
  );
}
