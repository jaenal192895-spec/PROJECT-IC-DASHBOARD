import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, Save, Trash2, CheckCircle, Store, FileText, ExternalLink, Edit3 } from 'lucide-react';

export default function MenuAdjustment() {
  const [historicalData, setHistoricalData] = useState([]);
  const [previewData, setPreviewData] = useState([]);
  const [masterCabang, setMasterCabang] = useState([]);
  const [selectedToko, setSelectedToko] = useState('');
  const [tanggalAdj, setTanggalAdj] = useState(new Date().toISOString().split('T')[0]);
  const [statusAdj, setStatusAdj] = useState('Create');
  const [rootCause, setRootCause] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [buktiFiles, setBuktiFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filterCabangHist, setFilterCabangHist] = useState('ALL');
  const [filterStatusHist, setFilterStatusHist] = useState('ALL');
  const [isEditingHist, setIsEditingHist] = useState(false);
  const [editRootCause, setEditRootCause] = useState('');
  const [editActionPlan, setEditActionPlan] = useState('');
  const [editBuktiFiles, setEditBuktiFiles] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = async () => {
    const { data: jCabang } = await supabase.from('jadwal_so').select('kode_toko, nama_toko').order('nama_toko', { ascending: true });
    if (jCabang) {
      const unik = [];
      const seen = new Set();
      jCabang.forEach(j => {
        const nama = (j.nama_toko || '').trim();
        if (nama && !seen.has(nama)) { seen.add(nama); unik.push({ kode_toko: j.kode_toko, nama_cabang: nama }); }
      });
      setMasterCabang(unik);
    }
    const { data: adj } = await supabase.from('log_adjustment').select('*').order('id', { ascending: false }).limit(3000);
    if (adj) setHistoricalData(adj);
  };

  useEffect(() => { loadData(); }, []);

  const countWords = (txt) => (String(txt || '').trim() ? String(txt || '').trim().split(/\s+/).length : 0);

  const formatTanggalUpload = (item) => {
    if (item.waktu_upload) return item.waktu_upload;
    if (item.created_at) {
      const d = new Date(item.created_at);
      if (!isNaN(d)) {
        const tgl = d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        return `${tgl} ${jam}`;
      }
    }
    if (item.tanggal) {
      const p = String(item.tanggal).split('-');
      if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
      return item.tanggal;
    }
    return '-';
  };

  const handleExcelUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!selectedToko) { alert('Pilih Nama Cabang terlebih dahulu!'); e.target.value = ''; return; }
    const kodeToko = masterCabang.find(c => c.nama_cabang === selectedToko)?.kode_toko || '-';
    const now = new Date();
    const waktuStr = `${now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
        const hIdx = rawRows.findIndex(r => Array.isArray(r) && r.some(c => ['NAMA BARANG', 'BARCODE'].includes(String(c || '').trim().toUpperCase())));
        const start = hIdx >= 0 ? hIdx : 0;
        const headers = rawRows[start].map(h => String(h || '').trim().toUpperCase());
        const getCol = (row, keys) => { const idx = headers.findIndex(h => keys.some(k => h.includes(k))); return idx >= 0 ? row[idx] : ''; };

        const parsed = [];
        for (let i = start + 1; i < rawRows.length; i++) {
          const row = rawRows[i];
          if (!row || !row.length) continue;
          const nama = String(getCol(row, ['NAMA BARANG']) || '').trim();
          const sku = String(getCol(row, ['BARCODE']) || '').trim();
          if ((!nama && !sku) || nama.toUpperCase().includes('TOTAL')) continue;

          const rawStok = String(getCol(row, ['STOK SAA', 'STOK']) || '').trim();
          const stokAwal = (rawStok === '' || rawStok === '-' || isNaN(Number(rawStok))) ? null : Number(rawStok);
          const qtyAdj = Number(getCol(row, ['QTY ADJUST']) || 0);
          const rawFinal = String(getCol(row, ['QTY F', 'FINAL']) || '').trim();
          const qtyFinal = (rawFinal === '' || rawFinal === '-' || isNaN(Number(rawFinal))) ? (stokAwal !== null ? stokAwal + qtyAdj : null) : Number(rawFinal);

          parsed.push({
            waktu_upload: waktuStr, tanggal: tanggalAdj, no_referensi: `ADJ-${tanggalAdj.replace(/-/g, '')}`,
            kode_toko: kodeToko, nama_toko: selectedToko, sku, nama_barang: nama,
            size: String(getCol(row, ['SIZE']) || '').trim(), tahun_produksi: String(getCol(row, ['TAHUN PROD']) || '').trim(),
            stok_saat_ini: stokAwal, qty_selisih: qtyAdj, qty_final: qtyFinal, nilai_adjustment: 0,
            akar_masalah: rootCause, action_plan: actionPlan, pic: 'IC Team', status: statusAdj
          });
        }
        if (!parsed.length) alert('Data tidak terbaca. Pastikan header sesuai template.');
        else setPreviewData(parsed);
      } catch (err) { alert('Gagal baca Excel: ' + err.message); }
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const uploadBanyakBukti = async (fileList) => {
    if (!fileList || fileList.length === 0) return { urlStr: '', namaStr: '' };
    const urls = [];
    const names = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const cleanName = `${Date.now()}_${i}_${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error } = await supabase.storage.from('dokumen-ic').upload(`adjustment/${cleanName}`, f);
      if (error) throw new Error(`Gagal upload ${f.name}: ` + error.message);
      const { data } = supabase.storage.from('dokumen-ic').getPublicUrl(`adjustment/${cleanName}`);
      if (data?.publicUrl) {
        urls.push(data.publicUrl);
        names.push(f.name);
      }
    }
    return { urlStr: JSON.stringify(urls), namaStr: JSON.stringify(names) };
  };

  const parseDaftarBukti = (info) => {
    if (!info || !info.bukti_url) return [];
    try {
      const urls = JSON.parse(info.bukti_url);
      const names = info.bukti_nama ? JSON.parse(info.bukti_nama) : [];
      if (Array.isArray(urls)) {
        return urls.map((u, idx) => ({ url: u, nama: names[idx] || `Lampiran ${idx + 1}` }));
      }
    } catch {
      return [{ url: info.bukti_url, nama: info.bukti_nama || 'Lampiran Bukti' }];
    }
    return [];
  };

  const simpanKeHistorical = async () => {
    if (!previewData.length) return;
    setLoading(true);
    try {
      const bukti = await uploadBanyakBukti(buktiFiles);
      const payload = previewData.map(({ waktu_upload, ...item }) => ({
        ...item, tanggal: tanggalAdj, akar_masalah: rootCause, action_plan: actionPlan,
        status: statusAdj, bukti_url: bukti.urlStr, bukti_nama: bukti.namaStr
      }));
      for (let i = 0; i < payload.length; i += 200) {
        const { error } = await supabase.from('log_adjustment').insert(payload.slice(i, i + 200));
        if (error) throw error;
      }
      alert(`Berhasil menyimpan ${payload.length} baris untuk ${selectedToko}!`);
      setFilterCabangHist(selectedToko); setIsEditingHist(false); setPreviewData([]);
      setSelectedToko(''); setRootCause(''); setActionPlan(''); setBuktiFiles([]);
      loadData();
    } catch (err) { alert('Gagal menyimpan: ' + err.message); }
    setLoading(false);
  };

  const simpanEditHistorical = async () => {
    if (filterCabangHist === 'ALL') return;
    setSavingEdit(true);
    try {
      const upd = { akar_masalah: editRootCause, action_plan: editActionPlan };
      if (editBuktiFiles.length > 0) {
        const lama = parseDaftarBukti(infoAktif);
        const baru = await uploadBanyakBukti(editBuktiFiles);
        const baruUrls = JSON.parse(baru.urlStr);
        const baruNames = JSON.parse(baru.namaStr);
        upd.bukti_url = JSON.stringify([...lama.map(x => x.url), ...baruUrls]);
        upd.bukti_nama = JSON.stringify([...lama.map(x => x.nama), ...baruNames]);
      }
      const { error } = await supabase.from('log_adjustment').update(upd).eq('nama_toko', filterCabangHist);
      if (error) throw error;
      alert('Berhasil memperbarui Reason, Action Plan & Bukti!');
      setIsEditingHist(false); setEditBuktiFiles([]); loadData();
    } catch (err) { alert('Gagal update: ' + err.message); }
    setSavingEdit(false);
  };

  const ubahStatusCabang = async (toko, st) => {
    const { error } = await supabase.from('log_adjustment').update({ status: st }).eq('nama_toko', toko);
    if (!error) loadData();
  };

  const hapusCabangHistorical = async (toko) => {
    if (!window.confirm(`Hapus seluruh data adjustment cabang "${toko}"?`)) return;
    const { error } = await supabase.from('log_adjustment').delete().eq('nama_toko', toko);
    if (!error) { setIsEditingHist(false); if (filterCabangHist === toko) setFilterCabangHist('ALL'); loadData(); }
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Nama Barang', 'Barcode', 'Size', 'Tahun Produksi', 'Stok Saat Ini', 'Qty Adjustment', 'Qty Final'],
      ['D. ARABELA 08 NERO', '49660013726090', '37', '2609', '-', 1, '-']
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Adjustment');
    XLSX.writeFile(wb, 'Template_Stock_Adjustment.xlsx');
  };

  const listCabang = [...new Set(historicalData.map(h => h.nama_toko).filter(Boolean))];
  const isPreview = previewData.length > 0;
  const dataTampil = isPreview ? previewData : historicalData.filter(i =>
    (filterCabangHist === 'ALL' || i.nama_toko === filterCabangHist) &&
    (filterStatusHist === 'ALL' || i.status === filterStatusHist)
  );

  const exportAdjustmentExcel = () => {
    if (!dataTampil.length) { alert('Tidak ada data untuk di-export.'); return; }
    const rows = dataTampil.map(r => ({
      'Tanggal Upload': formatTanggalUpload(r),
      'Nama Cabang': r.nama_toko || '-',
      'Nama Barang': r.nama_barang || '-',
      'Barcode': r.sku || '-',
      'Size': r.size || '-',
      'Tahun Prod': r.tahun_produksi || '-',
      'Stok Saat Ini': r.stok_saat_ini !== null && !isNaN(Number(r.stok_saat_ini)) ? Number(r.stok_saat_ini) : '-',
      'Qty Adjustment': Number(r.qty_selisih || 0),
      'Qty Final': r.qty_final !== null && !isNaN(Number(r.qty_final)) ? Number(r.qty_final) : '-',
      'Status': r.status || 'Create',
      'Reason (Root Cause)': r.akar_masalah || '-',
      'Action Plan (Improvement)': r.action_plan || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stock_Adjustment');
    const label = isPreview ? selectedToko : (filterCabangHist !== 'ALL' ? filterCabangHist : 'Semua_Cabang');
    XLSX.writeFile(wb, `Export_Adjustment_${String(label).replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
  };

  const infoAktif = !isPreview && filterCabangHist !== 'ALL' ? historicalData.find(h => h.nama_toko === filterCabangHist) : null;
  const daftarBuktiAktif = parseDaftarBukti(infoAktif);
  const totalStok = dataTampil.reduce((s, r) => s + Number(r.stok_saat_ini || 0), 0);
  const totalAdj = dataTampil.reduce((s, r) => s + Number(r.qty_selisih || 0), 0);
  const totalFinal = dataTampil.reduce((s, r) => s + Number(r.qty_final || 0), 0);
  const hasStok = dataTampil.some(r => r.stok_saat_ini !== null && !isNaN(Number(r.stok_saat_ini)));
  const hasFinal = dataTampil.some(r => r.qty_final !== null && !isNaN(Number(r.qty_final)));
  const gridCols = '120px minmax(220px, 2fr) 140px 65px 85px 100px 115px 85px 115px';

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ background: '#fff', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontSize: '19px', fontWeight: 'bold', margin: 0 }}>Input & Pengajuan Stock Adjustment</h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: '2px 0 0' }}>Pilih Nama Cabang (Terjadwal SO), upload Excel Adjustment, lampirkan multi-file JPEG/PDF, lalu isi Reason & Action Plan</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={exportAdjustmentExcel} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '7px 12px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '12.5px' }}>
              <FileSpreadsheet size={16} color="#2563eb" /> Export Excel
            </button>
            <button onClick={downloadTemplate} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', padding: '7px 12px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '12.5px' }}>
              <FileSpreadsheet size={16} color="#16a34a" /> Download Template Excel
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '14px', alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>Nama Cabang (Terjadwal SO) *</label>
            <select value={selectedToko} onChange={e => setSelectedToko(e.target.value)} style={{ width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>
              <option value="">-- Pilih Nama Cabang --</option>
              {masterCabang.map((c, idx) => <option key={idx} value={c.nama_cabang}>{c.kode_toko ? `${c.kode_toko} - ` : ''}{c.nama_cabang}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>Tanggal Adjustment</label>
            <input type="date" value={tanggalAdj} onChange={e => setTanggalAdj(e.target.value)} style={{ width: '100%', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} />
          </div>
          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>Status Pengajuan</label>
            <select value={statusAdj} onChange={e => setStatusAdj(e.target.value)} style={{ width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>
              <option value="Create">Create</option><option value="Pending Review">Pending Review</option><option value="On Progress">On Progress</option><option value="Approved">Approved</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>Bukti Temuan (Multi JPEG/PDF)</label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: buktiFiles.length > 0 ? '#eff6ff' : '#f8fafc', color: buktiFiles.length > 0 ? '#1d4ed8' : '#334155', border: '1px solid #cbd5e1', padding: '8px 10px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '12.5px' }}>
              <FileText size={15} /> {buktiFiles.length > 0 ? `${buktiFiles.length} File Dipilih` : 'Pilih Multi JPEG / PDF'}
              <input type="file" multiple accept=".jpg,.jpeg,.png,.pdf" onChange={e => setBuktiFiles(Array.from(e.target.files))} style={{ display: 'none' }} />
            </label>
          </div>
          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>File Excel Adjustment *</label>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', background: selectedToko ? '#16a34a' : '#94a3b8', color: '#fff', padding: '8px 12px', borderRadius: '6px', fontWeight: 'bold', cursor: selectedToko ? 'pointer' : 'not-allowed', fontSize: '13px' }}>
              <Upload size={15} /> Upload Excel
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} disabled={!selectedToko} style={{ display: 'none' }} />
            </label>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
              <span>Reason / Akar Masalah (Root Cause)</span>
              <span style={{ color: '#94a3b8' }}>{countWords(rootCause).toLocaleString('id-ID')} / max 10.000 text</span>
            </div>
            <textarea rows={3} value={rootCause} onChange={e => setRootCause(e.target.value)} style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', resize: 'vertical' }} />
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
              <span>Action Plan (Improvement)</span>
              <span style={{ color: '#94a3b8' }}>{countWords(actionPlan).toLocaleString('id-ID')} / max 10.000 text</span>
            </div>
            <textarea rows={3} value={actionPlan} onChange={e => setActionPlan(e.target.value)} style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', resize: 'vertical' }} />
          </div>
        </div>
      </div>

      {isPreview && (
        <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', padding: '14px 20px', borderRadius: '10px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e3a8a', fontSize: '13.5px' }}>
            <CheckCircle size={20} color="#2563eb" />
            <span><b>Preview Adjustment ({selectedToko}):</b> {previewData.length} SKU • Qty Adj: <b>{totalAdj > 0 ? `+${totalAdj}` : totalAdj}</b> {buktiFiles.length > 0 ? `• ${buktiFiles.length} Lampiran Bukti` : ''}</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={simpanKeHistorical} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#2563eb', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
              <Save size={16} /> {loading ? 'Menyimpan...' : 'Simpan ke Historical'}
            </button>
            <button onClick={() => setPreviewData([])} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#dc2626', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
              <Trash2 size={16} /> Batal
            </button>
          </div>
        </div>
      )}

      {!isPreview && (
        <div style={{ background: '#fff', padding: '14px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <Store size={18} color="#1e3a5f" />
              <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>Historical Stock Adjustment:</span>
              <select value={filterCabangHist} onChange={e => { setFilterCabangHist(e.target.value); setIsEditingHist(false); }} style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', minWidth: '240px', background: '#f8fafc' }}>
                <option value="ALL">Semua Cabang ({listCabang.length} Toko)</option>
                {listCabang.map((nama, i) => <option key={i} value={nama}>{nama}</option>)}
              </select>
              <select value={filterStatusHist} onChange={e => setFilterStatusHist(e.target.value)} style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', background: '#f8fafc' }}>
                <option value="ALL">Semua Status</option>
                <option value="Create">Create</option>
                <option value="Pending Review">Pending Review</option>
                <option value="On Progress">On Progress</option>
                <option value="Approved">Approved</option>
              </select>
            </div>

            {filterCabangHist !== 'ALL' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <select value={infoAktif?.status || 'Create'} onChange={e => ubahStatusCabang(filterCabangHist, e.target.value)} style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #93c5fd', background: '#eff6ff', color: '#1d4ed8', fontWeight: '700', fontSize: '12.5px' }}>
                  <option value="Create">Status: Create</option>
                  <option value="Pending Review">Status: Pending Review</option>
                  <option value="On Progress">Status: On Progress</option>
                  <option value="Approved">Status: Approved</option>
                </select>
                {!isEditingHist && (
                  <button onClick={() => { setEditRootCause(infoAktif?.akar_masalah || ''); setEditActionPlan(infoAktif?.action_plan || ''); setEditBuktiFiles([]); setIsEditingHist(true); }} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '6px', border: '1px solid #fde68a', background: '#fefce8', color: '#a16207', fontWeight: '600', fontSize: '12.5px', cursor: 'pointer' }}>
                    <Edit3 size={14} /> Edit Reason & Bukti
                  </button>
                )}
                <button onClick={() => hapusCabangHistorical(filterCabangHist)} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: '600', fontSize: '12.5px', cursor: 'pointer' }}>
                  <Trash2 size={14} /> Hapus Data Cabang
                </button>
              </div>
            )}
          </div>

          {infoAktif && !isEditingHist && (
            <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', fontSize: '12.5px' }}>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: '700', color: '#1e3a5f', marginBottom: '4px' }}>Reason / Akar Masalah (Root Cause):</div>
                <div style={{ color: '#334155', whiteSpace: 'pre-wrap' }}>{infoAktif.akar_masalah || '-'}</div>
              </div>
              <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: '700', color: '#1e3a5f', marginBottom: '4px' }}>Action Plan (Improvement):</div>
                <div style={{ color: '#334155', whiteSpace: 'pre-wrap' }}>{infoAktif.action_plan || '-'}</div>
              </div>
              <div style={{ background: '#eff6ff', padding: '10px 12px', borderRadius: '8px', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ fontWeight: '700', color: '#1e3a8a' }}>Bukti Temuan / Sanggahan ({daftarBuktiAktif.length} File):</div>
                {daftarBuktiAktif.length === 0 ? (
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>Belum ada file bukti terlampir</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {daftarBuktiAktif.map((b, bIdx) => (
                      <a key={bIdx} href={b.url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#2563eb', color: '#fff', padding: '5px 10px', borderRadius: '6px', textDecoration: 'none', fontWeight: '600', fontSize: '11.5px' }}>
                        <ExternalLink size={13} /> {b.nama}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {infoAktif && isEditingHist && (
            <div style={{ marginTop: '14px', background: '#fefce8', border: '1px solid #fde68a', padding: '14px', borderRadius: '8px' }}>
              <div style={{ fontWeight: '700', fontSize: '13px', color: '#854d0e', marginBottom: '10px' }}>Edit Catatan & Tambah Lampiran Bukti — {filterCabangHist}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                    <span>Reason / Akar Masalah (Root Cause)</span>
                    <span style={{ color: '#94a3b8' }}>{countWords(editRootCause).toLocaleString('id-ID')} / max 10.000 text</span>
                  </div>
                  <textarea rows={3} value={editRootCause} onChange={e => setEditRootCause(e.target.value)} style={{ width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#fff' }} />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                    <span>Action Plan (Improvement)</span>
                    <span style={{ color: '#94a3b8' }}>{countWords(editActionPlan).toLocaleString('id-ID')} / max 10.000 text</span>
                  </div>
                  <textarea rows={3} value={editActionPlan} onChange={e => setEditActionPlan(e.target.value)} style={{ width: '100%', padding: '8px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#fff' }} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#fff', border: '1px solid #cbd5e1', padding: '7px 12px', borderRadius: '6px', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer', color: '#1e3a8a' }}>
                  <Upload size={14} /> {editBuktiFiles.length > 0 ? `${editBuktiFiles.length} File Baru Dipilih` : 'Tambah Upload Bukti JPEG / PDF (Bisa Banyak File)'}
                  <input type="file" multiple accept=".jpg,.jpeg,.png,.pdf" onChange={e => setEditBuktiFiles(Array.from(e.target.files))} style={{ display: 'none' }} />
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={simpanEditHistorical} disabled={savingEdit} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '7px 14px', borderRadius: '6px', fontWeight: 'bold', fontSize: '12.5px', cursor: 'pointer' }}>{savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}</button>
                  <button onClick={() => setIsEditingHist(false)} style={{ background: '#fff', color: '#475569', border: '1px solid #cbd5e1', padding: '7px 12px', borderRadius: '6px', fontWeight: '600', fontSize: '12.5px', cursor: 'pointer' }}>Batal</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ background: '#fff', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
        <div style={{ minWidth: '1045px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '8px', background: '#e0f2fe', padding: '9px 12px', fontSize: '12.5px', fontWeight: 'bold', borderRadius: '6px 6px 0 0', color: '#0369a1', alignItems: 'center' }}>
            <div style={{ gridColumn: 'span 5', textAlign: 'right', paddingRight: '12px' }}>SUBTOTAL ({dataTampil.length} SKU):</div>
            <div style={{ textAlign: 'center' }}>{hasStok ? totalStok.toLocaleString('id-ID') : '-'}</div>
            <div style={{ textAlign: 'center', color: totalAdj < 0 ? '#dc2626' : totalAdj > 0 ? '#16a34a' : '#0369a1' }}>{totalAdj > 0 ? `+${totalAdj}` : totalAdj}</div>
            <div style={{ textAlign: 'center' }}>{hasFinal ? totalFinal.toLocaleString('id-ID') : '-'}</div>
            <div></div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '8px', background: '#1e3a5f', color: '#fff', padding: '10px 12px', fontSize: '12px', fontWeight: 'bold', alignItems: 'center' }}>
            <div>Tanggal Upload</div>
            <div>Nama Barang</div>
            <div>Barcode</div>
            <div style={{ textAlign: 'center' }}>Size</div>
            <div style={{ textAlign: 'center' }}>Tahun Prod</div>
            <div style={{ textAlign: 'center' }}>Stok Saat Ini</div>
            <div style={{ textAlign: 'center' }}>Qty Adjustment</div>
            <div style={{ textAlign: 'center' }}>Qty Final</div>
            <div style={{ textAlign: 'center' }}>Status</div>
          </div>

          {dataTampil.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              Belum ada data Stock Adjustment.
            </div>
          ) : (
            dataTampil.map((item, idx) => {
              const adjVal = Number(item.qty_selisih || 0);
              const badge =
                item.status === 'Approved'
                  ? { background: '#dcfce7', color: '#166534' }
                  : item.status === 'On Progress'
                  ? { background: '#dbeafe', color: '#1e40af' }
                  : item.status === 'Pending Review'
                  ? { background: '#fef3c7', color: '#92400e' }
                  : { background: '#f1f5f9', color: '#475569' };

              return (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '8px', padding: '9px 12px', fontSize: '12px', borderBottom: '1px solid #e2e8f0', alignItems: 'center' }}>
                  <div style={{ fontSize: '11.5px', color: '#475569' }}>{formatTanggalUpload(item)}</div>
                  <div>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{item.nama_barang}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{item.nama_toko}</div>
                  </div>
                  <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>{item.sku || '-'}</div>
                  <div style={{ textAlign: 'center' }}>{item.size || '-'}</div>
                  <div style={{ textAlign: 'center' }}>{item.tahun_produksi || '-'}</div>
                  <div style={{ textAlign: 'center' }}>{item.stok_saat_ini !== null && !isNaN(Number(item.stok_saat_ini)) ? item.stok_saat_ini : '-'}</div>
                  <div style={{ textAlign: 'center', fontWeight: 'bold', color: adjVal < 0 ? '#dc2626' : adjVal > 0 ? '#16a34a' : '#0f172a' }}>
                    {adjVal > 0 ? `+${adjVal}` : adjVal}
                  </div>
                  <div style={{ textAlign: 'center', fontWeight: '700' }}>{item.qty_final !== null && !isNaN(Number(item.qty_final)) ? item.qty_final : '-'}</div>
                  <div style={{ textAlign: 'center' }}>
                    <span style={{ ...badge, padding: '3px 9px', borderRadius: '10px', fontSize: '11px', fontWeight: '700' }}>
                      {item.status || 'Create'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
