import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import * as XLSX from 'xlsx';
import { Plus, Trash2, Upload, FileSpreadsheet, Search } from 'lucide-react';

export default function MenuSource() {
  const [cabangList, setCabangList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const [search, setSearch] = useState('');
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [form, setForm] = useState({
    kode_toko: '',
    tipe_cabang: 'BOUTIQUE',
    nama_cabang: '',
    task_owner: 'IC Team'
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const loadData = async () => {
    const { data: dCabang } = await supabase
      .from('master_cabang')
      .select('*')
      .order('id', { ascending: true });

    const { data: dJadwal } = await supabase
      .from('jadwal_so')
      .select('kode_toko, nama_toko, jenis_so, tanggal_plan, tanggal_selesai, status')
      .order('tanggal_plan', { ascending: true });

    if (dCabang) setCabangList(dCabang);
    if (dJadwal) setJadwalList(dJadwal);
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatOwner = (val) => {
    const s = String(val || '').trim();
    if (!s || s === 'IC (Reza & Jaenal)') return 'IC Team';
    return s;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama_cabang.trim()) return;
    const { error } = await supabase.from('master_cabang').insert([form]);
    if (!error) {
      setForm({ ...form, kode_toko: '', nama_cabang: '' });
      loadData();
    } else {
      alert('Gagal menambah cabang: ' + error.message);
    }
  };

  const hapusCabang = async (id, nama) => {
    if (!window.confirm(`Hapus cabang "${nama}" dari Master Source?`)) return;
    const { error } = await supabase.from('master_cabang').delete().eq('id', id);
    if (!error) loadData();
  };

  const resetSemuaCabang = async () => {
    if (!window.confirm('Yakin ingin menghapus SEMUA daftar cabang di Master Source?')) return;
    const { error } = await supabase.from('master_cabang').delete().neq('id', 0);
    if (!error) loadData();
  };

  const handleExcelImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
        const hIdx = rawRows.findIndex(r =>
          Array.isArray(r) && r.some(c => ['NAMA_CABANG', 'NAMA CABANG', 'STORE'].includes(String(c || '').trim().toUpperCase()))
        );
        const start = hIdx >= 0 ? hIdx : 0;
        const headers = rawRows[start].map(h => String(h || '').trim().toUpperCase());
        const getCol = (row, keys) => {
          const idx = headers.findIndex(h => keys.some(k => h.includes(k)));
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
            task_owner: formatOwner(getCol(row, ['TASK_OWNER', 'TASK OWNER', 'OWNER', 'PIC']))
          });
        }

        if (rowsToInsert.length === 0) {
          alert('Data cabang tidak ditemukan di file Excel.');
        } else {
          const { error } = await supabase.from('master_cabang').insert(rowsToInsert);
          if (error) throw error;
          alert(`Berhasil mengimpor ${rowsToInsert.length} cabang!`);
          loadData();
        }
      } catch (err) {
        alert('Gagal import Excel: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Kode_Toko', 'Tipe_Cabang', 'Nama_Cabang', 'Task_Owner'],
      ['BTQ-001', 'BOUTIQUE', 'BOUTIQUE ALAM SUTERA', 'IC Team'],
      ['DPT-001', 'DEPT STORE', 'SOGO PLAZA SENAYAN', 'IC Team']
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Master_Cabang');
    XLSX.writeFile(wb, 'Template_Master_Cabang.xlsx');
  };

  const getInfoKpiCabang = (item) => {
    const semuaJadwal = jadwalList
      .filter(j => (j.nama_toko || '').trim().toUpperCase() === (item.nama_cabang || '').trim().toUpperCase())
      .sort((a, b) => (a.tanggal_plan || '').localeCompare(b.tanggal_plan || ''));

    const terbaru = semuaJadwal[semuaJadwal.length - 1] || null;
    const visitJadwal = semuaJadwal.filter(j => (j.jenis_so || '').toLowerCase().includes('visit'));
    const visitDone = visitJadwal.filter(j => j.status === 'Done').length;

    return {
      terbaru,
      visitJadwal,
      totalVisitJadwal: visitJadwal.length,
      visitDone
    };
  };

  const filtered = cabangList.filter(item =>
    (item.nama_cabang || '').toLowerCase().includes(search.toLowerCase()) ||
    (item.kode_toko || '').toLowerCase().includes(search.toLowerCase()) ||
    (item.tipe_cabang || '').toLowerCase().includes(search.toLowerCase()) ||
    formatOwner(item.task_owner).toLowerCase().includes(search.toLowerCase())
  );

  const gridCols = '45px 90px 100px 2fr 125px 105px 105px 225px 45px';
  return (
    <div style={{ padding: isMobile ? '12px' : '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ fontSize: isMobile ? '18px' : '20px', fontWeight: 'bold', margin: 0 }}>Master Source — Database Cabang</h2>
          <p style={{ fontSize: '12.5px', color: '#64748b', margin: '2px 0 0' }}>
            Start Date, Due Date & Progress KPI (2x Visit SO/Tahun) otomatis sinkron dari menu Jadwal SO
          </p>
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

      <form
        onSubmit={handleSubmit}
        style={{
          background: '#fff',
          padding: isMobile ? '14px' : '16px',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          marginBottom: '18px',
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : '120px 160px 1fr 190px 130px',
          gap: '10px',
          alignItems: 'end',
        }}
      >
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Kode_Toko</label>
          <input placeholder="BTQ-001" value={form.kode_toko} onChange={e => setForm({ ...form, kode_toko: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Tipe_Cabang</label>
          <select value={form.tipe_cabang} onChange={e => setForm({ ...form, tipe_cabang: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#fff' }}>
            <option value="BOUTIQUE">BOUTIQUE</option>
            <option value="DEPT STORE">DEPT STORE</option>
            <option value="WAREHOUSE">WAREHOUSE</option>
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Nama_Cabang *</label>
          <input placeholder="Contoh: BOUTIQUE ALAM SUTERA" value={form.nama_cabang} onChange={e => setForm({ ...form, nama_cabang: e.target.value })} required style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>Task_Owner</label>
          <select value={form.task_owner} onChange={e => setForm({ ...form, task_owner: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#fff' }}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f8fafc', padding: '7px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', width: isMobile ? '100%' : '300px', boxSizing: 'border-box' }}>
            <Search size={15} color="#94a3b8" />
            <input placeholder="Cari nama cabang, kode, tipe, atau PIC..." value={search} onChange={e => setSearch(e.target.value)} style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '13px' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', fontWeight: '700', color: '#4f46e5' }}>Total: {filtered.length} Cabang</span>
            <button onClick={resetSemuaCabang} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
              Reset List
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <div style={{ minWidth: '1000px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: gridCols, background: '#1e3a5f', color: '#fff', padding: '10px', fontSize: '12px', fontWeight: 'bold', borderRadius: '6px 6px 0 0' }}>
              <div>No</div>
              <div>Kode_Toko</div>
              <div>Tipe_Cabang</div>
              <div>Nama_Cabang</div>
              <div>Task_Owner</div>
              <div>Start Date (SO)</div>
              <div>Due Date (SO)</div>
              <div>Progress KPI (Visit)</div>
              <div>Hapus</div>
            </div>

            {filtered.map((item, idx) => {
              const kpi = getInfoKpiCabang(item);
              const jadwal = kpi.terbaru;
              return (
                <div key={item.id || idx} style={{ display: 'grid', gridTemplateColumns: gridCols, padding: '9px 10px', fontSize: '12.5px', borderBottom: '1px solid #f1f5f9', alignItems: 'center' }}>
                  <div style={{ color: '#64748b' }}>{idx + 1}</div>
                  <div style={{ fontWeight: '600' }}>{item.kode_toko || '-'}</div>
                  <div>{item.tipe_cabang}</div>
                  <div style={{ fontWeight: '700', color: '#0f172a' }}>{item.nama_cabang}</div>
                  <div style={{ color: '#475569', fontWeight: '600' }}>{formatOwner(item.task_owner)}</div>
                  <div style={{ color: jadwal ? '#0f172a' : '#94a3b8', fontWeight: jadwal ? '600' : '400' }}>
                    {jadwal?.tanggal_plan || 'Belum dijadwal'}
                  </div>
                  <div style={{ color: jadwal ? '#0f172a' : '#94a3b8', fontWeight: jadwal ? '600' : '400' }}>
                    {jadwal?.tanggal_selesai || jadwal?.tanggal_plan || '-'}
                  </div>
                  <div>
                    {kpi.totalVisitJadwal === 0 ? (
                      <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>Belum jadwal Visit</span>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{
                          display: 'inline-block',
                          width: 'fit-content',
                          padding: '3px 8px',
                          borderRadius: '10px',
                          fontSize: '11px',
                          fontWeight: '700',
                          background: kpi.visitDone >= 2 ? '#dcfce7' : kpi.visitDone === 1 ? '#fef3c7' : '#e0f2fe',
                          color: kpi.visitDone >= 2 ? '#166534' : kpi.visitDone === 1 ? '#92400e' : '#0369a1'
                        }}>
                          {kpi.visitDone >= 2
                            ? '✓ 2/2 Visit Lengkap (KPI)'
                            : kpi.visitDone === 1
                            ? 'Visit 1 Selesai (1/2 KPI)'
                            : `Jadwal Visit ${kpi.totalVisitJadwal}x (0 Done)`}
                        </span>
                        {kpi.visitJadwal.slice(0, 2).map((v, vIdx) => {
                          const tglMulai = v.tanggal_plan || '-';
                          const tglAkhir = v.tanggal_selesai || v.tanggal_plan || '-';
                          const rentang = tglMulai === tglAkhir ? tglMulai : `${tglMulai} s/d ${tglAkhir}`;
                          return (
                            <div key={vIdx} style={{ fontSize: '10.5px', color: v.status === 'Done' ? '#15803d' : '#64748b', fontWeight: '600' }}>
                              • Visit {vIdx + 1}: {rentang} ({v.status})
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
      </div>
    </div>
  );
}
