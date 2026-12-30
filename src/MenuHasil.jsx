import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, Save, Trash2, CheckCircle, Store, Filter } from 'lucide-react';

export default function MenuHasil() {
  const [historicalData, setHistoricalData] = useState([]);
  const [previewData, setPreviewData] = useState([]);
  const [masterCabang, setMasterCabang] = useState([]);
  const [selectedToko, setSelectedToko] = useState('');
  const [tanggalSO, setTanggalSO] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);

  const [filterCabangHist, setFilterCabangHist] = useState('ALL');
  const [filterKategori, setFilterKategori] = useState('ALL');
  const [hanyaSelisih, setHanyaSelisih] = useState(false);

  const loadData = async () => {
    const { data: cabang } = await supabase.from('master_cabang').select('kode_toko, nama_cabang').order('nama_cabang', { ascending: true });
    if (cabang) setMasterCabang(cabang);

    let allRows = [];
    for (let i = 0; i < 6; i++) {
      const { data } = await supabase.from('hasil_so').select('*').order('id', { ascending: false }).range(i * 1000, i * 1000 + 999);
      if (data && data.length > 0) {
        allRows = [...allRows, ...data];
        if (data.length < 1000) break;
      } else break;
    }
    setHistoricalData(allRows);
    if (allRows.length > 0 && filterCabangHist === 'ALL') {
      setFilterCabangHist(allRows[0].nama_toko);
    }
  };

  useEffect(() => { loadData(); }, []);

  const parseAngka = (val) => {
    if (typeof val === 'number') return val;
    const str = String(val || '').trim();
    if (!str) return 0;
    const clean = str.replace(/\./g, '').replace(/,/g, '.').replace(/[^0-9.-]/g, '');
    return Number(clean) || 0;
  };

  const formatRupiah = (num) => {
    const n = Number(num || 0);
    if (n < 0) return `-${Math.abs(n).toLocaleString('id-ID')}`;
    return n.toLocaleString('id-ID');
  };

  const formatTanggalUpload = (item) => {
    if (item.waktu_upload) return item.waktu_upload;
    if (item.created_at) {
      const d = new Date(item.created_at);
      if (!isNaN(d)) {
        const tgl = d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
        const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        return `${tgl} ${jam}`;
      }
    }
    if (item.tanggal_so) {
      const p = String(item.tanggal_so).split('-');
      if (p.length === 3) return `${p[2]}/${p[1]}/${p[0].slice(-2)}`;
      return item.tanggal_so;
    }
    return '-';
  };

  const handleExcelUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!selectedToko) { alert('Pilih Nama Toko terlebih dahulu!'); e.target.value = ''; return; }

    const cabangObj = masterCabang.find(c => c.nama_cabang === selectedToko);
    const kodeTokoTerpilih = cabangObj?.kode_toko || '-';
    const now = new Date();
    const tglStr = now.toISOString().split('T')[0];
    const waktuStr = `${now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' })} ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
    setTanggalSO(tglStr);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'binary' });
        const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
        const hIdx = rawRows.findIndex(r => Array.isArray(r) && r.some(c => ['BARCODE', 'PRODUCT NAME', 'NAMA BARANG'].includes(String(c || '').trim().toUpperCase())));
        const start = hIdx >= 0 ? hIdx : 0;
        const headers = rawRows[start].map(h => String(h || '').trim().toUpperCase());
        const getCol = (row, keys, exclude = []) => {
          const idx = headers.findIndex(h => keys.some(k => h.includes(k)) && !exclude.some(ex => h.includes(ex)));
          return idx >= 0 ? row[idx] : '';
        };

        const parsed = [];
        for (let i = start + 1; i < rawRows.length; i++) {
          const row = rawRows[i];
          if (!row || !row.length) continue;
          const barcode = String(getCol(row, ['BARCODE']) || '').trim();
          const namaBarang = String(getCol(row, ['PRODUCT NAME', 'NAMA BARANG']) || '').trim();
          if ((!barcode && !namaBarang) || namaBarang.toUpperCase().includes('TOTAL')) continue;

          const hargaSatuan = parseAngka(getCol(row, ['VALUE', 'HARGA'], ['DIFF']));
          const qActual = parseAngka(getCol(row, ['QTY ACTUAL', 'FISIK']));
          const qSystem = parseAngka(getCol(row, ['QTY SYSTEM', 'SISTEM']));
          const diff = qActual - qSystem;
          const diffValue = diff * hargaSatuan;
          const remark = diff < 0 ? 'Minus' : diff > 0 ? 'Surplus' : 'Match';

          parsed.push({
            waktu_upload: waktuStr,
            tanggal_so: tglStr,
            kode_toko: String(getCol(row, ['LOCATION', 'KODE']) || kodeTokoTerpilih).trim() || kodeTokoTerpilih,
            nama_toko: selectedToko,
            barcode_sku: barcode,
            nama_barang: namaBarang,
            tahun_produksi: String(getCol(row, ['TAHUN PROD', 'THN PROD']) || '').trim(),
            size: String(getCol(row, ['SIZE']) || '').trim(),
            harga_satuan: hargaSatuan,
            type_kode: String(getCol(row, ['TYPE']) || '').trim(),
            kategori: String(getCol(row, ['CATEGORY', 'KATEGORI']) || '').trim(),
            qty_fisik: qActual,
            qty_sistem: qSystem,
            selisih_qty: diff,
            selisih_value: diffValue,
            keterangan: remark
          });
        }
        if (!parsed.length) alert('Data tidak terbaca. Pastikan kolom sesuai template.');
        else setPreviewData(parsed);
      } catch (err) { alert('Gagal baca Excel: ' + err.message); }
      e.target.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const simpanKeHistorical = async () => {
    if (!previewData.length) return;
    setLoading(true);
    try {
      const payload = previewData.map(({ waktu_upload, ...rest }) => rest);
      for (let i = 0; i < payload.length; i += 200) {
        const { error } = await supabase.from('hasil_so').insert(payload.slice(i, i + 200));
        if (error) throw error;
      }
      alert(`Berhasil menyimpan ${payload.length} baris hasil SO untuk ${selectedToko}!`);
      setFilterCabangHist(selectedToko);
      setPreviewData([]);
      setSelectedToko('');
      loadData();
    } catch (err) { alert('Gagal menyimpan: ' + err.message); }
    setLoading(false);
  };

  const hapusCabangHistorical = async (toko) => {
    if (!window.confirm(`Hapus seluruh data hasil SO cabang "${toko}"?`)) return;
    const { error } = await supabase.from('hasil_so').delete().eq('nama_toko', toko);
    if (!error) { setFilterCabangHist('ALL'); loadData(); }
  };

  const downloadTemplateManual = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['Location', 'Barcode', 'Product Name', 'Tahun Produksi', 'Size', 'Value', 'Type', 'Category', 'Qty Actual', 'Qty System', 'Diff', 'Diff Value', 'Remarks'],
      ['BTQ-001', '49660013726090', 'D. ARABELA 08 NERO', '2609', '37', 500000, 'D', 'Ladies', 2, 1, 1, 500000, 'Surplus'],
      ['BTQ-001', '49832013923040', 'D. ARABELA 20 TESTA DI MORO', '2304', '39', 1000000, 'D', 'Ladies', 3, 4, -1, -1000000, 'Minus']
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_SO');
    XLSX.writeFile(wb, 'Template_Hasil_SO.xlsx');
  };

  const listCabang = [...new Set(historicalData.map(h => h.nama_toko).filter(Boolean))];
  const isPreview = previewData.length > 0;
  const baseData = isPreview ? previewData : (filterCabangHist === 'ALL' ? historicalData : historicalData.filter(h => h.nama_toko === filterCabangHist));
  const listKategori = [...new Set(baseData.map(d => d.kategori).filter(Boolean))];

  const dataTampil = baseData.filter(item => {
    const mKat = filterKategori === 'ALL' ? true : item.kategori === filterKategori;
    const diff = Number(item.qty_fisik || 0) - Number(item.qty_sistem || 0);
    const mSelisih = hanyaSelisih ? diff !== 0 : true;
    return mKat && mSelisih;
  });

  const exportHasilExcel = () => {
    if (!dataTampil.length) { alert('Tidak ada data untuk di-export.'); return; }
    const rows = dataTampil.map(r => {
      const diff = Number(r.qty_fisik || 0) - Number(r.qty_sistem || 0);
      const val = Number(r.harga_satuan || 0);
      const diffVal = r.selisih_value !== undefined && r.selisih_value !== null ? Number(r.selisih_value) : diff * val;
      return {
        'Tanggal Upload': formatTanggalUpload(r),
        'Location': r.kode_toko || '-',
        'Barcode': r.barcode_sku || '-',
        'Product Name': r.nama_barang || '-',
        'Tahun Produksi': r.tahun_produksi || '-',
        'Size': r.size || '-',
        'Value': val,
        'Type': r.type_kode || '-',
        'Category': r.kategori || '-',
        'Qty Actual': Number(r.qty_fisik || 0),
        'Qty System': Number(r.qty_sistem || 0),
        'Diff': diff,
        'Diff Value': diffVal,
        'Remarks': diff < 0 ? 'Minus' : diff > 0 ? 'Surplus' : 'Match'
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hasil_SO');
    const label = isPreview ? selectedToko : (filterCabangHist !== 'ALL' ? filterCabangHist : 'Semua_Cabang');
    XLSX.writeFile(wb, `Hasil_SO_${String(label).replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`);
  };

  const sumActual = dataTampil.reduce((s, r) => s + Number(r.qty_fisik || 0), 0);
  const sumSystem = dataTampil.reduce((s, r) => s + Number(r.qty_sistem || 0), 0);
  const sumDiff = sumActual - sumSystem;
    const sumValueUnit = dataTampil.reduce((s, r) => s + Number(r.harga_satuan || 0), 0);
  const sumDiffVal = dataTampil.reduce((s, r) => {
    const d = Number(r.qty_fisik || 0) - Number(r.qty_sistem || 0);
    const v = Number(r.harga_satuan || 0);
    return s + (r.selisih_value !== undefined && r.selisih_value !== null ? Number(r.selisih_value) : d * v);
  }, 0);

  const discPct = sumValueUnit > 0
    ? ((sumDiffVal / sumValueUnit) * 100).toFixed(2)
    : '0.00';

  const akurasiPct = sumSystem > 0
    ? ((sumActual / sumSystem) * 100).toFixed(2)
    : '0.00';



  const gridCols = '0.85fr 0.65fr 1.1fr 1.85fr 0.55fr 0.5fr 0.85fr 0.42fr 0.68fr 0.58fr 0.58fr 0.48fr 0.9fr 0.65fr';

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ background: '#fff', padding: '16px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 'bold', margin: 0 }}>Input / Upload Hasil Stock Opname Baru</h2>
            <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0' }}>1. Pilih Nama Toko dari Master Source → 2. Upload Excel → 3. Simpan ke Historical</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={exportHasilExcel} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '7px 12px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '12px' }}>
              <FileSpreadsheet size={15} color="#2563eb" /> Export Excel
            </button>
            <button onClick={downloadTemplateManual} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', padding: '7px 12px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '12px' }}>
              <FileSpreadsheet size={15} color="#16a34a" /> Download Template Excel
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select value={selectedToko} onChange={e => setSelectedToko(e.target.value)} style={{ flex: 1, minWidth: '240px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', fontWeight: '600' }}>
            <option value="">-- Pilih Toko yang Akan Di-Upload Hasil SO --</option>
            {masterCabang.map((c, idx) => <option key={idx} value={c.nama_cabang}>{c.kode_toko ? `${c.kode_toko} - ` : ''}{c.nama_cabang}</option>)}
          </select>

          <input type="date" value={tanggalSO} readOnly style={{ padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', background: '#f8fafc', color: '#475569' }} />

          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', background: selectedToko ? '#16a34a' : '#94a3b8', color: '#fff', padding: '8px 14px', borderRadius: '6px', fontWeight: 'bold', cursor: selectedToko ? 'pointer' : 'not-allowed', fontSize: '13px' }}>
            <Upload size={15} /> Upload Excel Hasil SO
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} disabled={!selectedToko} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      {isPreview && (
        <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', padding: '12px 18px', borderRadius: '10px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e3a8a', fontSize: '13px' }}>
            <CheckCircle size={18} color="#2563eb" />
            <span><b>Preview Upload ({selectedToko}):</b> {previewData.length} SKU • Diff Value: <b>Rp {formatRupiah(sumDiffVal)}</b> ({discPct}% Discrepancy)</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={simpanKeHistorical} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#2563eb', color: '#fff', border: 'none', padding: '7px 14px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '12.5px' }}>
              <Save size={15} /> {loading ? 'Menyimpan...' : 'Simpan ke Historical'}
            </button>
            <button onClick={() => setPreviewData([])} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#dc2626', color: '#fff', border: 'none', padding: '7px 12px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '12.5px' }}>
              <Trash2 size={15} /> Batal
            </button>
          </div>
        </div>
      )}

      {!isPreview && (
        <div style={{ background: '#fff', padding: '12px 16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <Store size={17} color="#1e3a5f" />
            <span style={{ fontWeight: 'bold', fontSize: '13px' }}>Filter Cabang Sudah Upload ({listCabang.length} Toko):</span>
            <select value={filterCabangHist} onChange={e => { setFilterCabangHist(e.target.value); setFilterKategori('ALL'); }} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600', background: '#f8fafc' }}>
              <option value="ALL">Semua Cabang ({listCabang.length} Toko)</option>
              {listCabang.map((nama, i) => <option key={i} value={nama}>{nama}</option>)}
            </select>
          </div>
          {filterCabangHist !== 'ALL' && (
            <button onClick={() => hapusCabangHistorical(filterCabangHist)} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: '600', fontSize: '12px', cursor: 'pointer' }}>
              <Trash2 size={13} /> Hapus Data Cabang Ini
            </button>
          )}
        </div>
      )}

      <div style={{ background: '#fff', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 'bold', fontSize: '13.5px' }}>Detail: {isPreview ? selectedToko : filterCabangHist} ({dataTampil.length} SKU)</span>
            <button onClick={() => setFilterKategori('ALL')} style={{ padding: '4px 10px', borderRadius: '14px', border: 'none', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer', background: filterKategori === 'ALL' ? '#1e3a5f' : '#f1f5f9', color: filterKategori === 'ALL' ? '#fff' : '#475569' }}>Semua</button>
            {listKategori.map((kat, i) => (
              <button key={i} onClick={() => setFilterKategori(kat)} style={{ padding: '4px 10px', borderRadius: '14px', border: 'none', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer', background: filterKategori === kat ? '#1e3a5f' : '#f1f5f9', color: filterKategori === kat ? '#fff' : '#475569' }}>{kat}</button>
            ))}
          </div>
          <button onClick={() => setHanyaSelisih(!hanyaSelisih)} style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '5px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: hanyaSelisih ? '#fef2f2' : '#fff', color: hanyaSelisih ? '#dc2626' : '#334155', fontWeight: '600', fontSize: '11.5px', cursor: 'pointer' }}>
            <Filter size={13} /> Filter Selisih
          </button>
        </div>

        <div style={{ width: '100%' }}>
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '4px', background: '#e0f2fe', padding: '8px', fontSize: '11px', fontWeight: 'bold', borderRadius: '6px 6px 0 0', color: '#0369a1', alignItems: 'center' }}>
            <div style={{ gridColumn: 'span 6', textAlign: 'right', paddingRight: '8px' }}>
              SUBTOTAL ({dataTampil.length} SKU) • Akurasi: {akurasiPct}% | Discrepancy: {discPct}% :
            </div>
            <div style={{ textAlign: 'right' }}>{formatRupiah(sumValueUnit)}</div>
            <div></div>
            <div></div>
            <div style={{ textAlign: 'center' }}>{sumActual.toLocaleString('id-ID')}</div>
            <div style={{ textAlign: 'center' }}>{sumSystem.toLocaleString('id-ID')}</div>
            <div style={{ textAlign: 'center', color: sumDiff < 0 ? '#dc2626' : '#16a34a' }}>{sumDiff < 0 ? `(${Math.abs(sumDiff)})` : sumDiff}</div>
            <div style={{ textAlign: 'right', color: sumDiffVal < 0 ? '#dc2626' : '#16a34a' }}>{formatRupiah(sumDiffVal)}</div>
            <div></div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '4px', background: '#1e3a5f', color: '#fff', padding: '8px', fontSize: '10.5px', fontWeight: 'bold', alignItems: 'center' }}>
            <div>Tgl Upload</div>
            <div>Location</div>
            <div>Barcode</div>
            <div>Product Name</div>
            <div style={{ textAlign: 'center' }}>Thn</div>
            <div style={{ textAlign: 'center' }}>Size</div>
            <div style={{ textAlign: 'right' }}>Value</div>
            <div style={{ textAlign: 'center' }}>Type</div>
            <div>Category</div>
            <div style={{ textAlign: 'center' }}>Actual</div>
            <div style={{ textAlign: 'center' }}>System</div>
            <div style={{ textAlign: 'center' }}>Diff</div>
            <div style={{ textAlign: 'right' }}>Diff Value</div>
            <div style={{ textAlign: 'center' }}>Remarks</div>
          </div>

          {dataTampil.map((item, idx) => {
            const diff = Number(item.qty_fisik || 0) - Number(item.qty_sistem || 0);
            const val = Number(item.harga_satuan || 0);
            const diffVal = item.selisih_value !== undefined && item.selisih_value !== null ? Number(item.selisih_value) : diff * val;
            const rLabel = diff < 0 ? 'Minus' : diff > 0 ? 'Surplus' : 'Match';
            const rStyle = diff < 0 ? { background: '#fee2e2', color: '#dc2626' } : diff > 0 ? { background: '#dcfce7', color: '#16a34a' } : { background: '#f1f5f9', color: '#475569' };
            return (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '4px', padding: '7px 8px', fontSize: '11px', borderBottom: '1px solid #e2e8f0', alignItems: 'center' }}>
                <div style={{ fontSize: '10px', color: '#475569', whiteSpace: 'nowrap' }}>{formatTanggalUpload(item)}</div>
                <div style={{ fontSize: '10.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.kode_toko || '-'}</div>
                <div style={{ fontFamily: 'monospace', fontSize: '10.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.barcode_sku}>{item.barcode_sku || '-'}</div>
                <div style={{ fontWeight: '600', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.nama_barang}>{item.nama_barang}</div>
                <div style={{ textAlign: 'center' }}>{item.tahun_produksi || '-'}</div>
                <div style={{ textAlign: 'center' }}>{item.size || '-'}</div>
                <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatRupiah(val)}</div>
                <div style={{ textAlign: 'center' }}>{item.type_kode || '-'}</div>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.kategori || '-'}</div>
                <div style={{ textAlign: 'center' }}>{item.qty_fisik ?? 0}</div>
                <div style={{ textAlign: 'center' }}>{item.qty_sistem ?? 0}</div>
                <div style={{ textAlign: 'center', fontWeight: 'bold', color: diff < 0 ? '#dc2626' : diff > 0 ? '#16a34a' : '#0f172a' }}>{diff < 0 ? `(${Math.abs(diff)})` : diff}</div>
                <div style={{ textAlign: 'right', fontWeight: 'bold', whiteSpace: 'nowrap', color: diffVal < 0 ? '#dc2626' : diffVal > 0 ? '#16a34a' : '#0f172a' }}>{formatRupiah(diffVal)}</div>
                <div style={{ textAlign: 'center' }}><span style={{ ...rStyle, padding: '2px 6px', borderRadius: '10px', fontSize: '10px', fontWeight: '700' }}>{rLabel}</span></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
