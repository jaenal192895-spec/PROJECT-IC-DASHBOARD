import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { getCache, setCache, clearCache } from './dataCache';
import * as XLSX from 'xlsx';
import { Plus, Trash2, Upload, FileSpreadsheet, Search } from 'lucide-react';

export default function MenuSource() {
  const [cabangList, setCabangList] = useState(() => getCache('master_cabang') || []);
  const [jadwalList, setJadwalList] = useState(() => getCache('jadwal_so') || []);
  const [search, setSearch] = useState('');
  const [halaman, setHalaman] = useState(1);
  const perHalaman = 100;
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [form, setForm] = useState({ kode_toko: '', tipe_cabang: 'BOUTIQUE', nama_cabang: '', task_owner: 'IC Team' });

  const daftarTypeSO = ['Visit SO', 'Self SO'];
  const [filterTypeSO, setFilterTypeSO] = useState(['Visit SO', 'Self SO']);

  const toggleTypeSO = (tipe) => {
    setHalaman(1);
    setFilterTypeSO((prev) => (prev.includes(tipe) ? prev.filter((t) => t !== tipe) : [...prev, tipe]));
  };

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const loadData = async (forceRefresh = false) => {
    if (!forceRefresh && getCache('master_cabang') && getCache('jadwal_so')) {
      setCabangList(getCache('master_cabang'));
      setJadwalList(getCache('jadwal_so'));
      return;
    }
    const [{ data: dCabang }, { data: dJadwal }] = await Promise.all([
      supabase.from('master_cabang').select('*').order('id', { ascending: true }),
      supabase.from('jadwal_so').select('*').order('tanggal_plan', { ascending: true }),
    ]);
    if (dCabang) { setCache('master_cabang', dCabang); setCabangList(dCabang); }
    if (dJadwal) { setCache('jadwal_so', dJadwal); setJadwalList(dJadwal); }
  };

  useEffect(() => { loadData(false); }, []);

  const formatOwner = (val) => {
    const s = String(val || '').trim();
    return !s || s === 'IC (Reza & Jaenal)' ? 'IC Team' : s;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama_cabang.trim()) return;
    const { error } = await supabase.from('master_cabang').insert([form]);
    if (!error) {
      setForm({ ...form, kode_toko: '', nama_cabang: '' });
      clearCache(['master_cabang']);
      loadData(true);
    } else alert('Gagal menambah cabang: ' + error.message);
  };

  const hapusCabang = async (id, nama) => {
    if (!window.confirm(`Hapus cabang "${nama}" dari Master Source?`)) return;
    const { error } = await supabase.from('master_cabang').delete().eq('id', id);
    if (!error) { clearCache(['master_cabang']); loadData(true); }
  };

  const resetSemuaCabang = async () => {
    if (!window.confirm('Yakin ingin menghapus SEMUA daftar cabang di Master Source?')) return;
    const { error } = await supabase.from('master_cabang').delete().neq('id', 0);
    if (!error) { clearCache(['master_cabang']); setHalaman(1); loadData(true); }
  };

  const handleExcelImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
        const hIdx = rawRows.findIndex((r) => Array.isArray(r) && r.some((c) => ['NAMA_CABANG', 'NAMA CABANG', 'STORE'].includes(String(c || '').trim().toUpperCase())));
        const start = hIdx >= 0 ? hIdx : 0;
        const headers = rawRows[start].map((h) => String(h || '').trim().toUpperCase());
        const getCol = (row, keys) => {
          const idx = headers.findIndex((h) => keys.some((k) => h.includes(k)));
          return idx >= 0 ? row[idx] : '';
        };
        const rowsToInsert = [];
        for (let i = start + 1; i < rawRows.length; i++) {
          const row = rawRows[i];
          if (!row || !row.length) continue;
          const nama = String(getCol(row, ['NAMA_CABANG', 'NAMA CABANG', 'STORE']) || '').trim();
          if (!nama) continue;
          rowsToInsert.push({
            kode_toko: String(getCol(row, ['KODE_TOKO', 'KODE TOKO', 'KODE']) || '').trim(),
            tipe_cabang: String(getCol(row, ['TIPE_CABANG', 'TIPE CABANG', 'TIPE']) || 'BOUTIQUE').trim(),
            nama_cabang: nama,
            task_owner: formatOwner(getCol(row, ['TASK_OWNER', 'TASK OWNER', 'OWNER', 'PIC'])),
          });
        }
        if (rowsToInsert.length === 0) alert('Data cabang tidak ditemukan di file Excel.');
        else {
          const { error } = await supabase.from('master_cabang').insert(rowsToInsert);
          if (error) throw error;
          alert(`Berhasil mengimpor ${rowsToInsert.length} cabang!`);
          clearCache(['master_cabang']);
          loadData(true);
        }
      } catch (err) { alert('Gagal import Excel: ' + err.message); }
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Kode_Toko', 'Tipe_Cabang', 'Nama_Cabang', 'Task_Owner'],
      ['BTQ-001', 'BOUTIQUE', 'BOUTIQUE ALAM SUTERA', 'IC Team'],
      ['DPT-001', 'DEPT STORE', 'SOGO PLAZA SENAYAN', 'IC Team'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Master_Cabang');
    XLSX.writeFile(wb, 'Template_Master_Cabang.xlsx');
  };

  const getInfoKpiCabang = (item) => {
    const semuaJadwal = jadwalList
      .filter((j) => (j.nama_toko || '').trim().toUpperCase() === (item.nama_cabang || '').trim().toUpperCase())
      .sort((a, b) => (a.tanggal_plan || '').localeCompare(b.tanggal_plan || ''));
    const visitJadwal = semuaJadwal.filter((j) => (j.jenis_so || '').toLowerCase().includes('visit'));
    const selfJadwal = semuaJadwal.filter((j) => (j.jenis_so || '').toLowerCase().includes('self'));
    return {
      terbaruVisit: visitJadwal[visitJadwal.length - 1] || null,
      terbaruSelf: selfJadwal[selfJadwal.length - 1] || null,
      visitJadwal,
      totalVisitJadwal: visitJadwal.length,
      visitDone: visitJadwal.filter((j) => j.status === 'Done').length,
      jenisList: Array.from(new Set(semuaJadwal.map((j) => (j.jenis_so || '').trim()).filter(Boolean))),
    };
  };

  const showVisitCol = filterTypeSO.includes('Visit SO');
  const showSelfCol = filterTypeSO.includes('Self SO');

  const filtered = cabangList.filter((item) => {
    const matchText =
      (item.nama_cabang || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.kode_toko || '').toLowerCase().includes(search.toLowerCase()) ||
      (item.tipe_cabang || '').toLowerCase().includes(search.toLowerCase()) ||
      formatOwner(item.task_owner).toLowerCase().includes(search.toLowerCase());
    const kpi = getInfoKpiCabang(item);
    const matchTypeSO = kpi.jenisList.length === 0 ? filterTypeSO.length === daftarTypeSO.length : kpi.jenisList.some((j) => filterTypeSO.includes(j));
    return matchText && matchTypeSO;
  });

  const gridCols = showVisitCol && showSelfCol ? '42px 80px 90px 1.6fr 100px 95px 155px 155px 205px 42px' : '42px 85px 95px 1.8fr 110px 100px 175px 215px 45px';
  const totalHalaman = Math.max(1, Math.ceil(filtered.length / perHalaman));
  const halamanAman = Math.min(halaman, totalHalaman);
  const dataHalamanIni = filtered.slice((halamanAman - 1) * perHalaman, halamanAman * perHalaman);
  return (
    <div style={{ padding: isMobile ? '12px' : '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ fontSize: isMobile ? '18px' : '20px', fontWeight: 'bold', margin: 0 }}>Master Source — Database Cabang</h2>
          <p style={{ fontSize: '12.5px', color: '#64748b', margin: '2px 0 0' }}>Start Date, Due Date & Progress KPI (2x Visit SO/Tahun) otomatis sinkron dari menu Jadwal SO</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={downloadTemplate} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#fff', color: '#0f172a', border: '1px solid #cbd5e1', padding: '8px 14px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '13px' }}>
            <FileSpreadsheet size={16} color="#16a34a" /> Template Excel
          </button>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#16a34a', color: '#fff', padding: '8px 14px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
            <Upload size={16} /> Import List Toko (Excel)
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelImport} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ background: '#fff', padding: isMobile ? '14px' : '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '18px', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '120px 160px 1fr 190px 130px', gap: '10px', alignItems: 'end' }}>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Kode_Toko</label>
          <input placeholder="BTQ-001" value={form.kode_toko} onChange={(e) => setForm({ ...form, kode_toko: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Tipe_Cabang</label>
          <select value={form.tipe_cabang} onChange={(e) => setForm({ ...form, tipe_cabang: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#fff' }}>
            <option value="BOUTIQUE">BOUTIQUE</option>
            <option value="DEPT STORE">DEPT STORE</option>
            <option value="WAREHOUSE">WAREHOUSE</option>
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Nama_Cabang *</label>
          <input placeholder="Contoh: BOUTIQUE ALAM SUTERA" value={form.nama_cabang} onChange={(e) => setForm({ ...form, nama_cabang: e.target.value })} required style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Task_Owner</label>
          <select value={form.task_owner} onChange={(e) => setForm({ ...form, task_owner: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#fff' }}>
            <option value="IC Team">IC Team</option>
            <option value="Self SO Store">Self SO Store</option>
          </select>
        </div>
        <button type="submit" style={{ width: '100%', background: '#4f46e5', color: '#fff', border: 'none', padding: '9px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', fontSize: '13px' }}>
          <Plus size={16} /> Tambah
        </button>
      </form>

      <div style={{ background: '#fff', padding: isMobile ? '14px' : '18px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', width: isMobile ? '100%' : 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', padding: '7px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', width: isMobile ? '100%' : '270px', boxSizing: 'border-box' }}>
              <Search size={15} color="#94a3b8" />
              <input placeholder="Cari nama cabang, kode, tipe, atau PIC..." value={search} onChange={(e) => { setSearch(e.target.value); setHalaman(1); }} style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '13px' }} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f8fafc', padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}>
              <span style={{ fontWeight: '700', color: '#475569' }}>Type SO:</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontWeight: '600', color: '#0f172a' }}>
                <input type="checkbox" checked={filterTypeSO.length === daftarTypeSO.length} onChange={(e) => { setFilterTypeSO(e.target.checked ? [...daftarTypeSO] : []); setHalaman(1); }} style={{ cursor: 'pointer' }} />
                <span>Semua Type</span>
              </label>
              {daftarTypeSO.map((tipe) => (
                <label key={tipe} style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: '#334155' }}>
                  <input type="checkbox" checked={filterTypeSO.includes(tipe)} onChange={() => toggleTypeSO(tipe)} style={{ cursor: 'pointer' }} />
                  <span>{tipe}</span>
                </label>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: '700', color: '#4f46e5' }}>Total: {filtered.length} Cabang</span>
            <button onClick={resetSemuaCabang} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>Reset List</button>
          </div>
        </div>

        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div style={{ minWidth: showVisitCol && showSelfCol ? '1180px' : '1020px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: gridCols, background: '#1e3a5f', color: '#fff', padding: '10px', fontSize: '12px', fontWeight: 'bold', borderRadius: '6px 6px 0 0', gap: '6px' }}>
              <div>No</div><div>Kode_Toko</div><div>Tipe_Cabang</div><div>Nama_Cabang</div><div>Task_Owner</div><div>Type SO</div>
              {showVisitCol && <div>Jadwal Visit SO</div>}
              {showSelfCol && <div>Jadwal Self SO</div>}
              <div>Progress KPI (Visit)</div><div>Hapus</div>
            </div>

            {dataHalamanIni.map((item, idx) => {
              const kpi = getInfoKpiCabang(item);
              const jenisDitampilkan = kpi.jenisList.filter((j) => filterTypeSO.includes(j));
              const ownerText = formatOwner(item.task_owner);
              const isIC = ownerText === 'IC Team';

              const renderRentangTanggal = (jadObj) => {
                if (!jadObj || !jadObj.tanggal_plan) return <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>Belum dijadwal</span>;
                const mulai = jadObj.tanggal_plan;
                const selesai = jadObj.tanggal_selesai || mulai;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                    <span style={{ display: 'inline-grid', gridTemplateColumns: '36px 1fr', background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', width: 'fit-content' }}>
                      <span>Start:</span><span>{mulai}</span>
                    </span>
                    <span style={{ display: 'inline-grid', gridTemplateColumns: '36px 1fr', background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', width: 'fit-content' }}>
                      <span>Due:</span><span>{selesai}</span>
                    </span>
                  </div>
                );
              };

              return (
                <div key={item.id || idx} style={{ display: 'grid', gridTemplateColumns: gridCols, padding: '9px 10px', fontSize: '12.5px', borderBottom: '1px solid #f1f5f9', alignItems: 'center', gap: '6px' }}>
                  <div style={{ color: '#64748b' }}>{(halamanAman - 1) * perHalaman + idx + 1}</div>
                  <div style={{ fontWeight: '600' }}>{item.kode_toko || '-'}</div>
                  <div>{item.tipe_cabang}</div>
                  <div style={{ fontWeight: '700', color: '#0f172a' }}>{item.nama_cabang}</div>
                  <div>
                    <span style={{ display: 'inline-block', background: isIC ? '#e0e7ff' : '#fef3c7', color: isIC ? '#1e3a8a' : '#92400e', border: isIC ? '1px solid #c7d2fe' : '1px solid #fde68a', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700', whiteSpace: 'nowrap' }}>
                      {ownerText}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {jenisDitampilkan.length === 0 ? (
                      <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>-</span>
                    ) : (
                      jenisDitampilkan.map((jType, jIdx) => (
                        <span key={jIdx} style={{ background: jType === 'Self SO' ? '#dcfce7' : '#eef2ff', color: jType === 'Self SO' ? '#15803d' : '#4f46e5', padding: '2px 7px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>
                          {jType}
                        </span>
                      ))
                    )}
                  </div>

                  {showVisitCol && <div>{renderRentangTanggal(kpi.terbaruVisit)}</div>}
                  {showSelfCol && <div>{renderRentangTanggal(kpi.terbaruSelf)}</div>}

                  <div>
                    {kpi.totalVisitJadwal === 0 ? (
                      <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>Belum jadwal Visit</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{ display: 'inline-block', width: 'fit-content', padding: '3px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: '700', background: kpi.visitDone >= 2 ? '#dcfce7' : kpi.visitDone === 1 ? '#fef3c7' : '#e0f2fe', color: kpi.visitDone >= 2 ? '#166534' : kpi.visitDone === 1 ? '#92400e' : '#0369a1' }}>
                          {kpi.visitDone >= 2 ? '✓ 2/2 Visit Lengkap (KPI)' : kpi.visitDone === 1 ? 'Visit 1 Selesai (1/2 KPI)' : `Jadwal Visit ${kpi.totalVisitJadwal}x (0 Done)`}
                        </span>
                        {kpi.visitJadwal.slice(0, 2).map((v, vIdx) => {
                          const tglMulai = v.tanggal_plan || '-';
                          const tglAkhir = v.tanggal_selesai || v.tanggal_plan || '-';
                          return (
                            <div key={vIdx} style={{ fontSize: '10.5px', color: v.status === 'Done' ? '#15803d' : '#64748b', fontWeight: '600' }}>
                              • Visit {vIdx + 1}: {tglMulai === tglAkhir ? tglMulai : `${tglMulai} s/d ${tglAkhir}`} ({v.status})
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div>
                    <button onClick={() => hapusCabang(item.id, item.nama_cabang)} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '5px 7px', borderRadius: '6px', cursor: 'pointer' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {totalHalaman > 1 && (
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
            <span>Halaman <b>{halamanAman}</b> dari <b>{totalHalaman}</b> (Total {filtered.length} Cabang)</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={() => setHalaman((p) => Math.max(1, p - 1))} disabled={halamanAman === 1} style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === 1 ? '#f8fafc' : '#fff', cursor: halamanAman === 1 ? 'not-allowed' : 'pointer', fontWeight: '600' }}>← Sebelumnya</button>
              <button type="button" onClick={() => setHalaman((p) => Math.min(totalHalaman, p + 1))} disabled={halamanAman === totalHalaman} style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === totalHalaman ? '#f8fafc' : '#fff', cursor: halamanAman === totalHalaman ? 'not-allowed' : 'pointer', fontWeight: '600' }}>Berikutnya →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
