import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { TrendingUp, Search, RefreshCw } from 'lucide-react';

export default function MenuCompleted() {
  const [masterCabang, setMasterCabang] = useState([]);
  const [jadwalSO, setJadwalSO] = useState([]);
  const [hasilSO, setHasilSO] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTipe, setFilterTipe] = useState('ALL');
  const [filterStatusSO, setFilterStatusSO] = useState('ALL');
  const [loading, setLoading] = useState(false);

  const loadCompletedData = async () => {
    setLoading(true);
    try {
      const [{ data: cabData }, { data: jadData }, { data: hasData }] = await Promise.all([
        supabase.from('master_cabang').select('*').order('nama_cabang', { ascending: true }),
        supabase.from('jadwal_so').select('*').order('tanggal_plan', { ascending: true }),
        supabase.from('hasil_so').select('*').limit(10000),
      ]);

      setMasterCabang(cabData || []);
      setJadwalSO(jadData || []);
      setHasilSO(hasData || []);
    } catch (err) {
      console.error('Gagal memuat data Completed Hasil SO:', err.message);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCompletedData();
  }, []);

  const formatTanggalIndo = (tglStr) => {
    if (!tglStr || tglStr === '-') return '';
    const d = new Date(tglStr);
    if (isNaN(d.getTime())) return tglStr;
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Kelompokkan hasil_so per nama cabang & rincian kategori (Ladies, Mens, Acc, S.Bag)
  const mapHasilPerCabang = new Map();
  hasilSO.forEach((row) => {
    const nama = (row.location || row.nama_toko || '').trim().toUpperCase();
    if (!nama || nama === '-') return;

    if (!mapHasilPerCabang.has(nama)) {
      mapHasilPerCabang.set(nama, {
        tgl_upload: row.tgl_upload || row.tanggal_so || '',
        categories: {
          LADIES: { system: 0, actual: 0, diff: 0 },
          MENS: { system: 0, actual: 0, diff: 0 },
          ACC: { system: 0, actual: 0, diff: 0 },
          'S.BAG': { system: 0, actual: 0, diff: 0 },
        },
        totalSystem: 0,
        totalActual: 0,
        totalDiff: 0,
        totalValue: 0,
        totalDiffValue: 0,
      });
    }

    const entry = mapHasilPerCabang.get(nama);
    if (row.tgl_upload && (!entry.tgl_upload || row.tgl_upload > entry.tgl_upload)) {
      entry.tgl_upload = row.tgl_upload;
    }

    const actual = Number(row.actual ?? row.qty_actual ?? 0);
    const system = Number(row.system ?? row.qty_system ?? 0);
    const value = Number(row.value ?? 0);
    const diff = row.diff !== undefined && row.diff !== null ? Number(row.diff) : actual - system;
    const diffVal = row.diff_value !== undefined && row.diff_value !== null ? Number(row.diff_value) : diff * value;

    const rawCat = (row.category || row.kategori || '').trim().toUpperCase();
    let catKey = rawCat;
    if (rawCat === 'SBAG' || rawCat === 'S BAG' || rawCat === 'S.BAG') catKey = 'S.BAG';

    if (entry.categories[catKey]) {
      entry.categories[catKey].system += system;
      entry.categories[catKey].actual += actual;
      entry.categories[catKey].diff += diff;
    }

    entry.totalSystem += system;
    entry.totalActual += actual;
    entry.totalDiff += diff;
    entry.totalValue += value;
    entry.totalDiffValue += diffVal;
  });

  // Gabungkan daftar master_cabang dengan jadwal_so dan hasil_so
  const mapJadwal = new Map();
  jadwalSO.forEach((j) => {
    const nama = (j.nama_toko || '').trim().toUpperCase();
    if (nama) mapJadwal.set(nama, j);
  });

  const kartuCabang = masterCabang.map((cab) => {
    const namaAsli = (cab.nama_cabang || '').trim();
    const key = namaAsli.toUpperCase();
    const dataUpload = mapHasilPerCabang.get(key);
    const dataJadwal = mapJadwal.get(key);

    const sudahSO = Boolean(dataUpload);
    const tglTampil = dataUpload?.tgl_upload
      ? formatTanggalIndo(dataUpload.tgl_upload)
      : dataJadwal?.tanggal_plan
      ? formatTanggalIndo(dataJadwal.tanggal_plan)
      : 'Belum SO';

    const accuracy =
      sudahSO && dataUpload.totalSystem > 0
        ? ((dataUpload.totalActual / dataUpload.totalSystem) * 100).toFixed(2)
        : null;

    const discrepancy =
      sudahSO && dataUpload.totalValue > 0
        ? ((dataUpload.totalDiffValue / dataUpload.totalValue) * 100).toFixed(2)
        : null;

    return {
      id: cab.id || key,
      tipe: (cab.tipe_cabang || 'BOUTIQUE').toUpperCase(),
      nama: namaAsli,
      sudahSO,
      tglTampil,
      categories: dataUpload?.categories || {
        LADIES: { system: 0, actual: 0, diff: 0 },
        MENS: { system: 0, actual: 0, diff: 0 },
        ACC: { system: 0, actual: 0, diff: 0 },
        'S.BAG': { system: 0, actual: 0, diff: 0 },
      },
      totalSystem: dataUpload?.totalSystem || 0,
      totalActual: dataUpload?.totalActual || 0,
      totalDiff: dataUpload?.totalDiff || 0,
      accuracy,
      discrepancy,
    };
  });

  const totalSudahSO = kartuCabang.filter((k) => k.sudahSO).length;
  const tipeList = Array.from(new Set(kartuCabang.map((k) => k.tipe).filter(Boolean)));

  const kartuFiltered = kartuCabang
    .filter((k) => {
      const matchSearch = k.nama.toLowerCase().includes(searchTerm.toLowerCase());
      const matchTipe = filterTipe === 'ALL' || k.tipe === filterTipe;
      const matchStatus =
        filterStatusSO === 'ALL' ||
        (filterStatusSO === 'SUDAH' && k.sudahSO) ||
        (filterStatusSO === 'PENDING' && !k.sudahSO);
      return matchSearch && matchTipe && matchStatus;
    })
    // Urutkan yang sudah upload SO di posisi paling atas
    .sort((a, b) => Number(b.sudahSO) - Number(a.sudahSO));

  const formatAngka = (num) => new Intl.NumberFormat('id-ID').format(num || 0);
  return (
    <div style={{ padding: '24px', fontFamily: 'Inter, system-ui, sans-serif', color: '#0f172a', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      {/* Header Judul */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>Dashboard Inventory Control 2027</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: '#16a34a', fontWeight: '600' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block' }} />
          Supabase Connected
        </div>
      </div>

      {/* Header Filter Bar */}
      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <TrendingUp size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: '700', margin: '0 0 2px 0' }}>
              Completed Stock Opname Result SO Accuracy
            </h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
              Detailed inventory match percentage & category breakdown per branch ({totalSudahSO} / {kartuCabang.length} Cabang Sudah SO)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0 10px', backgroundColor: '#fff' }}>
            <Search size={14} color="#64748b" />
            <input
              placeholder="Cari cabang..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', outline: 'none', padding: '7px 8px', fontSize: '12.5px', width: '140px' }}
            />
          </div>

          <select
            value={filterTipe}
            onChange={(e) => setFilterTipe(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600' }}
          >
            <option value="ALL">Semua Tipe</option>
            {tipeList.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={filterStatusSO}
            onChange={(e) => setFilterStatusSO(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600' }}
          >
            <option value="ALL">Tampilkan Semua</option>
            <option value="SUDAH">Sudah SO ({totalSudahSO})</option>
            <option value="PENDING">Pending SO ({kartuCabang.length - totalSudahSO})</option>
          </select>

          <button
            onClick={loadCompletedData}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#2563eb', color: '#fff', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer' }}
          >
            <RefreshCw size={13} />
            {loading ? 'Memuat...' : 'Refresh Data'}
          </button>
        </div>
      </div>

      {/* Grid Kartu Cabang */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '16px' }}>
        {kartuFiltered.map((cab) => {
          const rowsCat = [
            { label: 'Ladies', data: cab.categories.LADIES },
            { label: 'Mens', data: cab.categories.MENS },
            { label: 'Acc', data: cab.categories.ACC },
            { label: 'S.Bag', data: cab.categories['S.BAG'] },
          ];

          const accNum = cab.accuracy !== null ? Number(cab.accuracy) : null;
          const discNum = cab.discrepancy !== null ? Number(cab.discrepancy) : null;

          return (
            <div
              key={cab.id}
              style={{
                backgroundColor: '#fff',
                border: cab.sudahSO ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxShadow: cab.sudahSO ? '0 2px 6px rgba(37, 99, 235, 0.06)' : 'none',
              }}
            >
              <div>
                {/* Badge Tipe & Status SO */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ backgroundColor: '#eff6ff', color: '#2563eb', fontSize: '10px', fontWeight: '700', padding: '3px 7px', borderRadius: '5px' }}>
                    {cab.tipe}
                  </span>
                  <span
                    style={{
                      backgroundColor: cab.sudahSO ? '#dcfce7' : '#f1f5f9',
                      color: cab.sudahSO ? '#166534' : '#64748b',
                      fontSize: '10.5px',
                      fontWeight: '700',
                      padding: '3px 8px',
                      borderRadius: '10px',
                    }}
                  >
                    {cab.sudahSO ? 'Completed SO' : 'Pending SO'}
                  </span>
                </div>

                {/* Nama Cabang & Tanggal */}
                <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#0f172a', marginBottom: '2px' }}>
                  {cab.nama}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '12px' }}>
                  IC Team • {cab.tglTampil}
                </div>

                {/* Tabel Kategori Breakdown */}
                <div style={{ backgroundColor: '#f8fafc', borderRadius: '8px', padding: '8px 10px', marginBottom: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 52px 52px 48px', fontSize: '11px', fontWeight: '700', color: '#64748b', paddingBottom: '6px', borderBottom: '1px solid #e2e8f0' }}>
                    <div>Category</div>
                    <div style={{ textAlign: 'right' }}>System</div>
                    <div style={{ textAlign: 'right' }}>Actual</div>
                    <div style={{ textAlign: 'right' }}>Diff</div>
                  </div>

                  {rowsCat.map((r) => (
                    <div key={r.label} style={{ display: 'grid', gridTemplateColumns: '1fr 52px 52px 48px', fontSize: '11.5px', padding: '5px 0', color: '#334155', borderBottom: '1px dashed #e2e8f0' }}>
                      <div>{r.label}</div>
                      <div style={{ textAlign: 'right' }}>{formatAngka(r.data.system)}</div>
                      <div style={{ textAlign: 'right' }}>{formatAngka(r.data.actual)}</div>
                      <div style={{ textAlign: 'right', fontWeight: '600', color: r.data.diff < 0 ? '#dc2626' : r.data.diff > 0 ? '#16a34a' : '#64748b' }}>
                        {formatAngka(r.data.diff)}
                      </div>
                    </div>
                  ))}

                  {/* Baris Total */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 52px 52px 48px', fontSize: '12px', fontWeight: '800', paddingTop: '6px', color: '#0f172a' }}>
                    <div>Total</div>
                    <div style={{ textAlign: 'right' }}>{formatAngka(cab.totalSystem)}</div>
                    <div style={{ textAlign: 'right' }}>{formatAngka(cab.totalActual)}</div>
                    <div style={{ textAlign: 'right', color: cab.totalDiff < 0 ? '#dc2626' : cab.totalDiff > 0 ? '#16a34a' : '#0f172a' }}>
                      {formatAngka(cab.totalDiff)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Accuracy Result & Discrepancy */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                <div>
                  <div style={{ fontSize: '10.5px', color: '#64748b' }}>Accuracy Result</div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '800',
                      color: accNum === null ? '#94a3b8' : accNum > 98 ? '#16a34a' : '#dc2626',
                    }}
                  >
                    {accNum === null ? '-' : `${cab.accuracy}%`}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '10.5px', color: '#64748b' }}>Discrepancy</div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '800',
                      color: discNum === null ? '#94a3b8' : discNum > -0.3 ? '#16a34a' : '#dc2626',
                    }}
                  >
                    {discNum === null ? '-' : `${cab.discrepancy}%`}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
