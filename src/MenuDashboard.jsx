import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { getCache, setCache, fetchAllRows } from './dataCache';
import {
  Building2,
  CheckCircle2,
  MapPin,
  UserCheck,
  Award,
  AlertTriangle,
  Clock,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react';

export default function MenuDashboard() {
  const [masterCabang, setMasterCabang] = useState(
    () => getCache('master_cabang') || []
  );
  const [jadwalSO, setJadwalSO] = useState(() => getCache('jadwal_so') || []);
  const [hasilSO, setHasilSO] = useState(() => getCache('hasil_so') || []);
  const [selectedPeriode, setSelectedPeriode] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState(() =>
    (getCache('jadwal_so') || []).map((j) => j.id)
  );
  const [halamanMon, setHalamanMon] = useState(1);
  const [halamanBelum, setHalamanBelum] = useState(1);
  const perHalaman = 100;
  const [loading, setLoading] = useState(false);

  const loadDashboardData = async (forceRefresh = false) => {
    if (
      !forceRefresh &&
      getCache('master_cabang') &&
      getCache('jadwal_so') &&
      getCache('hasil_so')
    ) {
      const cList = getCache('master_cabang');
      const jList = getCache('jadwal_so');
      const hList = getCache('hasil_so');
      setMasterCabang(cList);
      setJadwalSO(jList);
      setHasilSO(hList);
      setSelectedIds(jList.map((j) => j.id));
      return;
    }

    setLoading(true);
    try {
      const [{ data: cabData }, { data: jadData }, listHas] = await Promise.all([
        supabase
          .from('master_cabang')
          .select('*')
          .order('kode_toko', { ascending: true }),
        supabase
          .from('jadwal_so')
          .select('*')
          .order('tanggal_plan', { ascending: true }),
        fetchAllRows(
          supabase,
          'hasil_so',
          'id, tgl_upload, location, kode_toko, category, actual, system, value, diff, diff_value',
          'id',
          false
        ),
      ]);

      const listCab = cabData || [];
      const listJad = jadData || [];

      setCache('master_cabang', listCab);
      setCache('jadwal_so', listJad);
      setCache('hasil_so', listHas);

      setMasterCabang(listCab);
      setJadwalSO(listJad);
      setHasilSO(listHas);
      setSelectedIds(listJad.map((j) => j.id));
    } catch (err) {
      console.error('Gagal memuat data dashboard:', err.message);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadDashboardData(false);
  }, []);

  const periodeList = Array.from(
    new Set([
      ...jadwalSO.map((j) => j.periode).filter(Boolean),
      ...hasilSO
        .map((h) => (h.tgl_upload || '').slice(0, 7))
        .filter((p) => p.length === 7),
    ])
  ).sort();

  const jadwalFilteredPeriode = jadwalSO.filter(
    (j) => selectedPeriode === 'ALL' || j.periode === selectedPeriode
  );

  const jadwalTercentang = jadwalFilteredPeriode.filter((j) =>
    selectedIds.includes(j.id)
  );
  const isAllChecked =
    jadwalFilteredPeriode.length > 0 &&
    jadwalTercentang.length === jadwalFilteredPeriode.length;

  const setNamaTercentang = new Set(
    jadwalTercentang
      .map((j) => (j.nama_toko || '').trim().toUpperCase())
      .filter(Boolean)
  );

  const hasilFiltered = hasilSO.filter((h) => {
    const lolosPeriode =
      selectedPeriode === 'ALL' ||
      (h.tgl_upload || '').startsWith(selectedPeriode);
    const nama = (h.location || h.nama_toko || '').trim().toUpperCase();
    const lolosCentang = isAllChecked ? true : setNamaTercentang.has(nama);
    return lolosPeriode && lolosCentang;
  });

  const totalCabang = masterCabang.length;
  const countBoutique = masterCabang.filter((c) =>
    (c.tipe_cabang || '').toUpperCase().includes('BOUTIQUE')
  ).length;
  const countDeptStore = masterCabang.filter((c) =>
    (c.tipe_cabang || '').toUpperCase().includes('DEPT')
  ).length;
  const countWH = masterCabang.filter((c) => {
    const tipe = (c.tipe_cabang || '').toUpperCase();
    const nama = (c.nama_cabang || '').toUpperCase();
    return (
      tipe.includes('WH') ||
      tipe.includes('WAREHOUSE') ||
      nama.includes('WAREHOUSE')
    );
  }).length;

  const mapJenisSOByNama = new Map();
  const mapJenisSOByKode = new Map();
  jadwalSO.forEach((j) => {
    const namaKey = (j.nama_toko || '').trim().toUpperCase();
    const kodeKey = (j.kode_toko || '').trim().toUpperCase();
    const jenis = (j.jenis_so || 'Visit SO').trim();
    if (namaKey) mapJenisSOByNama.set(namaKey, jenis);
    if (kodeKey && kodeKey !== '-') mapJenisSOByKode.set(kodeKey, jenis);
  });

  const cabangUploadMap = new Map();
  hasilFiltered.forEach((row) => {
    const nama = (row.location || row.nama_toko || '').trim();
    const kode = (row.kode_toko || '').trim();
    if (!nama || nama === '-') return;

    const key = nama.toUpperCase();
    if (!cabangUploadMap.has(key)) {
      const jenisAcuan =
        mapJenisSOByNama.get(key) ||
        (kode && kode !== '-'
          ? mapJenisSOByKode.get(kode.toUpperCase())
          : null) ||
        'Visit SO';

      cabangUploadMap.set(key, {
        nama,
        kode,
        jenis_so: jenisAcuan,
      });
    }
  });

  const listCabangUploaded = Array.from(cabangUploadMap.values());

  const completedCount = listCabangUploaded.length;
  const completedPct =
    totalCabang > 0 ? ((completedCount / totalCabang) * 100).toFixed(1) : '0.0';

  const visitUploadedCount = listCabangUploaded.filter((c) =>
    c.jenis_so.toLowerCase().includes('visit')
  ).length;
  const visitPlannedCount = jadwalTercentang.filter((j) =>
    (j.jenis_so || '').toLowerCase().includes('visit')
  ).length;
  const visitResultPct =
    totalCabang > 0
      ? ((visitUploadedCount / totalCabang) * 100).toFixed(1)
      : '0.0';

  const selfUploadedCount = listCabangUploaded.filter((c) =>
    c.jenis_so.toLowerCase().includes('self')
  ).length;
  const selfPlannedCount = jadwalTercentang.filter((j) =>
    (j.jenis_so || '').toLowerCase().includes('self')
  ).length;
  const selfResultPct =
    totalCabang > 0
      ? ((selfUploadedCount / totalCabang) * 100).toFixed(1)
      : '0.0';

  const totalActualAll = hasilFiltered.reduce(
    (sum, r) => sum + Number(r.actual ?? r.qty_actual ?? 0),
    0
  );
  const totalSystemAll = hasilFiltered.reduce(
    (sum, r) => sum + Number(r.system ?? r.qty_system ?? 0),
    0
  );
  const avgAccuracyNum =
    totalSystemAll > 0 ? (totalActualAll / totalSystemAll) * 100 : null;

  const totalValueAll = hasilFiltered.reduce(
    (sum, r) => sum + Number(r.value ?? 0),
    0
  );
  const totalDiffValueAll = hasilFiltered.reduce(
    (sum, r) => sum + Number(r.diff_value ?? 0),
    0
  );
  const avgDiscrepancyNum =
    totalValueAll > 0 ? (totalDiffValueAll / totalValueAll) * 100 : null;

  const upcomingPlanCount = jadwalTercentang.filter((j) =>
    ['Planned', 'Plan'].includes((j.status || '').trim())
  ).length;

  const countCEO = jadwalTercentang.filter(
    (j) => (j.approval_status || '').trim().toUpperCase() === 'CEO'
  ).length;
  const countSOM = jadwalTercentang.filter(
    (j) => (j.approval_status || '').trim().toUpperCase() === 'SOM'
  ).length;
  const countSM = jadwalTercentang.filter(
    (j) => (j.approval_status || '').trim().toUpperCase() === 'SM'
  ).length;
  const countSK = jadwalTercentang.filter(
    (j) => (j.approval_status || '').trim().toUpperCase() === 'SK'
  ).length;
  const countIC = jadwalTercentang.filter(
    (j) => (j.approval_status || '').trim().toUpperCase() === 'IC'
  ).length;
  const totalApprovals = countCEO + countSOM + countSM + countSK + countIC;

  const monitoringRows = jadwalFilteredPeriode.filter((row) => {
    const matchSearch =
      (row.nama_toko || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (row.kode_toko || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchJenis = filterJenis === 'ALL' || row.jenis_so === filterJenis;
    const matchStatus = filterStatus === 'ALL' || row.status === filterStatus;
    return matchSearch && matchJenis && matchStatus;
  });

  const totalHalMon = Math.max(1, Math.ceil(monitoringRows.length / perHalaman));
  const halMonAman = Math.min(halamanMon, totalHalMon);
  const monitoringRowsPage = monitoringRows.slice(
    (halMonAman - 1) * perHalaman,
    halMonAman * perHalaman
  );

  const namaTerjadwalSet = new Set(
    jadwalSO.map((j) => (j.nama_toko || '').trim().toUpperCase())
  );
  const cabangBelumTerjadwal = masterCabang.filter(
    (c) => !namaTerjadwalSet.has((c.nama_cabang || '').trim().toUpperCase())
  );

  const totalHalBelum = Math.max(
    1,
    Math.ceil(cabangBelumTerjadwal.length / perHalaman)
  );
  const halBelumAman = Math.min(halamanBelum, totalHalBelum);
  const cabangBelumPage = cabangBelumTerjadwal.slice(
    (halBelumAman - 1) * perHalaman,
    halBelumAman * perHalaman
  );

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (isAllChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(jadwalFilteredPeriode.map((j) => j.id));
    }
  };

  const formatRupiah = (val) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val || 0);
  return (
    <div style={{ padding: '24px', fontFamily: 'Inter, system-ui, sans-serif', color: '#0f172a', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>Dashboard Inventory Control 2027</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: '#16a34a', fontWeight: '600' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block' }} />
          Supabase Connected
        </div>
      </div>

      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#2563eb', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Building2 size={22} />
          </div>
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: '#2563eb', letterSpacing: '0.5px' }}>
              ANNUAL AUDIT <span style={{ color: '#64748b', fontWeight: '500' }}>Owner: Jaenal IC</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '2px' }}>
              <span style={{ fontSize: '18px', fontWeight: '800' }}>Stock Opname Project</span>
              <span style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px' }}>
                TARGET 2X VISIT SO / TAHUN
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <select
            value={selectedPeriode}
            onChange={(e) => {
              setSelectedPeriode(e.target.value);
              setHalamanMon(1);
            }}
            style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', backgroundColor: '#fff' }}
          >
            <option value="ALL">Semua Periode</option>
            {periodeList.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <button
            onClick={() => loadDashboardData(true)}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '8px', border: 'none', backgroundColor: '#2563eb', color: '#fff', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
          >
            <RefreshCw size={14} />
            {loading ? 'Memuat...' : 'Refresh Data'}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '20px' }}>
        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>TOTAL CABANG</span>
            <Building2 size={16} color="#3b82f6" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a' }}>{totalCabang}</div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>{countBoutique} Boutique, {countDeptStore} Dept Store, {countWH} WH</div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>COMPLETED SO</span>
            <CheckCircle2 size={16} color="#16a34a" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#16a34a' }}>{completedCount}</div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>{completedPct}% dari total cabang</div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>VISIT SO RESULT</span>
            <MapPin size={16} color="#2563eb" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#2563eb' }}>{visitResultPct}%</div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>{visitUploadedCount}/{totalCabang} Cabang ({visitPlannedCount} plan)</div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>SELF SO RESULT</span>
            <UserCheck size={16} color="#6366f1" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#4f46e5' }}>{selfResultPct}%</div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>{selfUploadedCount}/{totalCabang} Cabang ({selfPlannedCount} plan)</div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>AVG SO RESULT</span>
            <Award size={16} color={avgAccuracyNum === null ? '#94a3b8' : avgAccuracyNum > 98 ? '#16a34a' : '#dc2626'} />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: avgAccuracyNum === null ? '#94a3b8' : avgAccuracyNum > 98 ? '#16a34a' : '#dc2626' }}>
            {avgAccuracyNum === null ? 'N/A' : `${avgAccuracyNum.toFixed(2)}%`}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>From {completedCount} cabang uploaded</div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>AVG DISCREPANCY</span>
            <AlertTriangle size={16} color={avgDiscrepancyNum === null ? '#94a3b8' : avgDiscrepancyNum > -0.3 ? '#16a34a' : '#dc2626'} />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: avgDiscrepancyNum === null ? '#94a3b8' : avgDiscrepancyNum > -0.3 ? '#16a34a' : '#dc2626' }}>
            {avgDiscrepancyNum === null ? 'N/A' : `${avgDiscrepancyNum.toFixed(2)}%`}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Diff Value: {formatRupiah(totalDiffValueAll)}
          </div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>UPCOMING PLAN</span>
            <Clock size={16} color="#eab308" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#ca8a04' }}>{upcomingPlanCount}</div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>Dates scheduled</div>
        </div>

        <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>APPROVALS</span>
            <TrendingUp size={16} color="#2563eb" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#2563eb' }}>{totalApprovals}</div>
          <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px', lineHeight: '1.4' }}>
            {countCEO} CEO · {countSOM} SOM · {countSM} SM · {countSK} SK · {countIC} IC
          </div>
        </div>
      </div>
      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '700', margin: 0 }}>Monitoring Jadwal & Realisasi Stock Opname</h3>
            <span style={{ backgroundColor: '#eff6ff', color: '#2563eb', fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px' }}>
              {isAllChecked ? 'Semua Toko Terpilih' : `${selectedIds.length} Terpilih`}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0 10px', backgroundColor: '#fff' }}>
              <Search size={14} color="#64748b" />
              <input
                placeholder="Cari cabang..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setHalamanMon(1);
                }}
                style={{ border: 'none', outline: 'none', padding: '7px 8px', fontSize: '12.5px', width: '150px' }}
              />
            </div>
            <select
              value={filterJenis}
              onChange={(e) => {
                setFilterJenis(e.target.value);
                setHalamanMon(1);
              }}
              style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600' }}
            >
              <option value="ALL">Semua Jenis SO</option>
              <option value="Visit SO">Visit SO</option>
              <option value="Self SO">Self SO</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setHalamanMon(1);
              }}
              style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600' }}
            >
              <option value="ALL">Semua Status</option>
              <option value="Planned">Plan</option>
              <option value="On-Progress">On-Progress</option>
              <option value="Done">Done</option>
              <option value="Pending Review">Pending Review</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '830px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '45px 115px 1fr 100px 105px 105px 115px 95px', backgroundColor: '#1e3a8a', color: '#fff', padding: '10px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: '700', alignItems: 'center' }}>
              <div><input type="checkbox" checked={isAllChecked} onChange={toggleSelectAll} title="Pilih / Hapus Semua" /></div>
              <div>Kode Toko</div>
              <div>Nama Cabang</div>
              <div style={{ textAlign: 'center' }}>Jenis SO</div>
              <div style={{ textAlign: 'center' }}>Start Date</div>
              <div style={{ textAlign: 'center' }}>Due Date</div>
              <div style={{ textAlign: 'center' }}>Status</div>
              <div style={{ textAlign: 'center' }}>Approval</div>
            </div>

            {monitoringRowsPage.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>Tidak ada jadwal SO yang sesuai filter.</div>
            ) : (
              monitoringRowsPage.map((row) => (
                <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '45px 115px 1fr 100px 105px 105px 115px 95px', padding: '11px 12px', borderBottom: '1px solid #f1f5f9', fontSize: '13px', alignItems: 'center' }}>
                  <div><input type="checkbox" checked={selectedIds.includes(row.id)} onChange={() => toggleSelectRow(row.id)} /></div>
                  <div style={{ color: '#2563eb', fontWeight: '700' }}>{row.kode_toko || '-'}</div>
                  <div style={{ fontWeight: '700', color: '#0f172a' }}>{row.nama_toko}</div>
                  <div style={{ textAlign: 'center', color: '#475569' }}>{row.jenis_so}</div>
                  <div style={{ textAlign: 'center', color: '#475569' }}>{row.tanggal_plan}</div>
                  <div style={{ textAlign: 'center', color: '#475569' }}>{row.tanggal_selesai || row.tanggal_plan}</div>
                  <div style={{ textAlign: 'center' }}>
                    <span style={{ padding: '3px 10px', borderRadius: '12px', fontSize: '11.5px', fontWeight: '700', backgroundColor: row.status === 'Done' ? '#dcfce7' : row.status === 'On-Progress' ? '#dbeafe' : '#fef9c3', color: row.status === 'Done' ? '#166534' : row.status === 'On-Progress' ? '#1e40af' : '#854d0e' }}>
                      {row.status === 'Planned' ? 'Plan' : row.status}
                    </span>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <span style={{ padding: '3px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', backgroundColor: row.approval_status === 'CEO' ? '#dbeafe' : row.approval_status && row.approval_status !== 'Pending' ? '#fef3c7' : '#f1f5f9', color: row.approval_status === 'CEO' ? '#1e40af' : '#334155' }}>
                      {row.approval_status || 'Pending'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {totalHalMon > 1 && (
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
            <span>
              Halaman <b>{halMonAman}</b> dari <b>{totalHalMon}</b> (Total {monitoringRows.length} Jadwal)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setHalamanMon((p) => Math.max(1, p - 1))}
                disabled={halMonAman === 1}
                style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halMonAman === 1 ? '#f8fafc' : '#fff', cursor: halMonAman === 1 ? 'not-allowed' : 'pointer', fontWeight: '600' }}
              >
                ← Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setHalamanMon((p) => Math.min(totalHalMon, p + 1))}
                disabled={halMonAman === totalHalMon}
                style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halMonAman === totalHalMon ? '#f8fafc' : '#fff', cursor: halMonAman === totalHalMon ? 'not-allowed' : 'pointer', fontWeight: '600' }}
              >
                Berikutnya →
              </button>
            </div>
          </div>
        )}
      </div>

      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Clock size={16} color="#ef4444" />
          <h3 style={{ fontSize: '15px', fontWeight: '700', margin: 0 }}>Daftar Cabang Belum Terjadwal SO ({cabangBelumTerjadwal.length} Cabang)</h3>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '650px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '60px 130px 150px 1fr 120px', backgroundColor: '#f8fafc', padding: '9px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', color: '#475569' }}>
              <div>No</div><div>Kode Toko</div><div>Tipe Cabang</div><div>Nama Cabang</div><div style={{ textAlign: 'right' }}>Task Owner</div>
            </div>

            {cabangBelumPage.map((cab, idx) => (
              <div key={cab.id || idx} style={{ display: 'grid', gridTemplateColumns: '60px 130px 150px 1fr 120px', padding: '10px 12px', borderBottom: '1px solid #f1f5f9', fontSize: '13px', alignItems: 'center' }}>
                <div style={{ color: '#64748b' }}>{(halBelumAman - 1) * perHalaman + idx + 1}</div>
                <div style={{ color: '#2563eb', fontWeight: '700' }}>{cab.kode_toko || '-'}</div>
                <div style={{ color: '#64748b', fontSize: '12px', fontWeight: '600' }}>{cab.tipe_cabang}</div>
                <div style={{ fontWeight: '700' }}>{cab.nama_cabang}</div>
                <div style={{ textAlign: 'right', color: '#64748b', fontSize: '12px' }}>IC Team</div>
              </div>
            ))}
          </div>
        </div>

        {totalHalBelum > 1 && (
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
            <span>
              Halaman <b>{halBelumAman}</b> dari <b>{totalHalBelum}</b> (Total {cabangBelumTerjadwal.length} Cabang)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setHalamanBelum((p) => Math.max(1, p - 1))}
                disabled={halBelumAman === 1}
                style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halBelumAman === 1 ? '#f8fafc' : '#fff', cursor: halBelumAman === 1 ? 'not-allowed' : 'pointer', fontWeight: '600' }}
              >
                ← Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setHalamanBelum((p) => Math.min(totalHalBelum, p + 1))}
                disabled={halBelumAman === totalHalBelum}
                style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halBelumAman === totalHalBelum ? '#f8fafc' : '#fff', cursor: halBelumAman === totalHalBelum ? 'not-allowed' : 'pointer', fontWeight: '600' }}
              >
                Berikutnya →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
