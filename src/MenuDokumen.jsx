import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { getCache, setCache, clearCache } from './dataCache';
import * as XLSX from 'xlsx';
import {
  FileText,
  Upload,
  RefreshCw,
  ExternalLink,
  Trash2,
  FileSpreadsheet,
  Store,
  Search,
  X,
} from 'lucide-react';

export default function MenuDokumen() {
  const [dokumenList, setDokumenList] = useState(
    () => getCache('dokumen_ic') || []
  );
  const [masterCabang, setMasterCabang] = useState(
    () => getCache('master_cabang') || []
  );
  const [selectedIds, setSelectedIds] = useState(() =>
    (getCache('dokumen_ic') || []).map((d) => d.id)
  );

  const [tabKategori, setTabKategori] = useState('Berita Acara SO');
  const [judul, setJudul] = useState('');
  const [selectedToko, setSelectedToko] = useState('');
  const [searchTokoInput, setSearchTokoInput] = useState('');
  const [showTokoDropdown, setShowTokoDropdown] = useState(false);
  const [keterangan, setKeterangan] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filterKategori, setFilterKategori] = useState('ALL');
  const [filterCabang, setFilterCabang] = useState('ALL');
  const [search, setSearch] = useState('');
  const [halaman, setHalaman] = useState(1);
  const perHalaman = 100;

  const loadData = async (forceRefresh = false) => {
    if (
      !forceRefresh &&
      getCache('master_cabang') &&
      getCache('dokumen_ic')
    ) {
      const cList = getCache('master_cabang');
      const dList = getCache('dokumen_ic');
      setMasterCabang(cList);
      setDokumenList(dList);
      setSelectedIds(dList.map((d) => d.id));
      return;
    }

    setLoading(true);
    const [{ data: dCabang }, { data: dDok }] = await Promise.all([
      supabase
        .from('master_cabang')
        .select('*')
        .order('nama_cabang', { ascending: true }),
      supabase
        .from('dokumen_ic')
        .select('*')
        .order('id', { ascending: false }),
    ]);

    if (dCabang) {
      setCache('master_cabang', dCabang);
      setMasterCabang(dCabang);
    }
    if (dDok) {
      setCache('dokumen_ic', dDok);
      setDokumenList(dDok);
      setSelectedIds(dDok.map((d) => d.id));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData(false);
  }, []);

  const formatLabelToko = (cab) =>
    cab
      ? `${cab.kode_toko ? `${cab.kode_toko} - ` : ''}${cab.nama_cabang}`
      : '';

  const deteksiCabangOtomatis = (teksGabungan) => {
    if (!teksGabungan || masterCabang.length === 0) return null;
    const upper = teksGabungan.toUpperCase();
    const sorted = [...masterCabang].sort(
      (a, b) => (b.nama_cabang || '').length - (a.nama_cabang || '').length
    );
    return (
      sorted.find((c) => {
        const nama = (c.nama_cabang || '').trim().toUpperCase();
        const kode = (c.kode_toko || '').trim().toUpperCase();
        return (
          (nama && upper.includes(nama)) ||
          (kode && kode.length >= 4 && upper.includes(kode))
        );
      }) || null
    );
  };

  const handleFileChange = (e) => {
    const picked = Array.from(e.target.files || []);
    setFiles(picked);
    if (picked.length > 0 && !selectedToko) {
      const gabunganNamaFile = picked
        .map((f) => f.name.replace(/[_-]/g, ' '))
        .join(' ');
      const cocok = deteksiCabangOtomatis(`${judul} ${gabunganNamaFile}`);
      if (cocok) {
        setSelectedToko(cocok.nama_cabang);
        setSearchTokoInput(formatLabelToko(cocok));
      }
    }
  };

  const handleJudulChange = (val) => {
    setJudul(val);
    if (!selectedToko) {
      const cocok = deteksiCabangOtomatis(val);
      if (cocok) {
        setSelectedToko(cocok.nama_cabang);
        setSearchTokoInput(formatLabelToko(cocok));
      }
    }
  };

  const cabangFilteredDropdown = masterCabang.filter((c) => {
    const q = searchTokoInput.trim().toLowerCase();
    if (!q) return true;
    const label = formatLabelToko(c).toLowerCase();
    return label.includes(q);
  });

  const pilihCabangDariSearch = (cab) => {
    if (!cab) {
      setSelectedToko('');
      setSearchTokoInput('');
    } else {
      setSelectedToko(cab.nama_cabang);
      setSearchTokoInput(formatLabelToko(cab));
    }
    setShowTokoDropdown(false);
  };
  const parseLampiran = (item) => {
    const rawUrl = item.file_url || item.url || '';
    const rawName = item.nama_file || item.judul || item.title || 'Lihat Dokumen';
    if (!rawUrl || rawUrl === '#') return [];
    try {
      const urls = JSON.parse(rawUrl);
      const names = rawName ? JSON.parse(rawName) : [];
      if (Array.isArray(urls)) {
        return urls.map((u, i) => ({ url: u, nama: names[i] || `File ${i + 1}` }));
      }
    } catch {
      return [{ url: rawUrl, nama: rawName }];
    }
    return [];
  };

  const formatTanggal = (item) => {
    if (!item.created_at) return '-';
    const d = new Date(item.created_at);
    if (isNaN(d)) return '-';
    return `${d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })} ${d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (files.length === 0) {
      alert('Pilih minimal 1 file PDF atau JPEG terlebih dahulu!');
      return;
    }

    setLoading(true);
    try {
      const uploadedUrls = [];
      const uploadedNames = [];

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const safeName = `${Date.now()}_${i}_${f.name.replace(
          /[^a-zA-Z0-9._-]/g,
          '_'
        )}`;
        const { error: upErr } = await supabase.storage
          .from('dokumen-ic')
          .upload(`arsip/${safeName}`, f, { upsert: true });
        if (upErr) throw new Error(`Gagal upload ${f.name}: ${upErr.message}`);

        const { data: pub } = supabase.storage
          .from('dokumen-ic')
          .getPublicUrl(`arsip/${safeName}`);
        if (pub?.publicUrl) {
          uploadedUrls.push(pub.publicUrl);
          uploadedNames.push(f.name);
        }
      }

      const gabungan = `${judul} ${uploadedNames
        .join(' ')
        .replace(/[_-]/g, ' ')}`;
      const cabangCocok = selectedToko
        ? masterCabang.find((c) => c.nama_cabang === selectedToko)
        : deteksiCabangOtomatis(gabungan);

      const judulFinal =
        judul.trim() || uploadedNames[0].replace(/\.[^/.]+$/, '');

      const payload = {
        title: judulFinal,
        judul: judulFinal,
        kategori: tabKategori,
        nama_toko: cabangCocok?.nama_cabang || selectedToko || '-',
        kode_toko: cabangCocok?.kode_toko || '-',
        file_url: JSON.stringify(uploadedUrls),
        nama_file: JSON.stringify(uploadedNames),
        keterangan: keterangan.trim(),
      };

      const { error: insErr } = await supabase
        .from('dokumen_ic')
        .insert([payload]);
      if (insErr) throw insErr;

      alert(`Berhasil mengunggah ${uploadedUrls.length} file ke "${judulFinal}"!`);
      setJudul('');
      setSelectedToko('');
      setSearchTokoInput('');
      setKeterangan('');
      setFiles([]);
      setHalaman(1);
      clearCache(['dokumen_ic']);
      await loadData(true);
    } catch (err) {
      alert('Gagal menyimpan dokumen: ' + err.message);
    }
    setLoading(false);
  };

  const hapusDokumen = async (id, namaDok) => {
    if (!window.confirm(`Hapus dokumen "${namaDok}"?`)) return;
    const { error } = await supabase.from('dokumen_ic').delete().eq('id', id);
    if (!error) {
      clearCache(['dokumen_ic']);
      await loadData(true);
    }
  };

  const listCabangFilter = [
    ...new Set(dokumenList.map((d) => d.nama_toko).filter((v) => v && v !== '-')),
  ];

  const filteredList = dokumenList.filter((item) => {
    const namaDok = item.judul || item.title || '';
    const mKat =
      filterKategori === 'ALL' ? true : (item.kategori || '') === filterKategori;
    const mCab =
      filterCabang === 'ALL' ? true : (item.nama_toko || '') === filterCabang;
    const q = search.toLowerCase();
    const mSearch =
      namaDok.toLowerCase().includes(q) ||
      (item.nama_toko || '').toLowerCase().includes(q) ||
      (item.kategori || '').toLowerCase().includes(q) ||
      (item.keterangan || '').toLowerCase().includes(q);
    return mKat && mCab && mSearch;
  });

  const totalHalaman = Math.max(1, Math.ceil(filteredList.length / perHalaman));
  const halamanAman = Math.min(halaman, totalHalaman);
  const dataHalamanIni = filteredList.slice(
    (halamanAman - 1) * perHalaman,
    halamanAman * perHalaman
  );

  const isAllChecked =
    filteredList.length > 0 &&
    filteredList.every((d) => selectedIds.includes(d.id));

  const toggleAll = () => {
    if (isAllChecked) {
      const visibleSet = new Set(filteredList.map((d) => d.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...filteredList.map((d) => d.id)]),
      ]);
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const exportDaftarExcel = () => {
    const targetData = filteredList.filter((d) => selectedIds.includes(d.id));
    if (targetData.length === 0) {
      alert('Centang minimal 1 dokumen untuk di-export ke Excel.');
      return;
    }
    const rows = targetData.map((d, idx) => {
      const lampiran = parseLampiran(d);
      return {
        No: idx + 1,
        'Tanggal Upload': formatTanggal(d),
        Kategori: d.kategori || '-',
        'Cabang / Toko': d.nama_toko || '-',
        'Judul Dokumen': d.judul || d.title || '-',
        'Jumlah File': lampiran.length,
        'Nama File': lampiran.map((l) => l.nama).join(', '),
        'Link Dokumen': lampiran.map((l) => l.url).join(' | '),
        Keterangan: d.keterangan || '-',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dokumen_IC');
    XLSX.writeFile(
      wb,
      `Rekap_Berita_Acara_SOP_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };
  return (
    <div style={{ padding: '24px', background: '#f8fafc', minHeight: '100%' }}>
      <div style={{ background: '#fff', padding: '18px 24px', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
            <FileText size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', margin: 0 }}>
              Berita Acara & SOP (Dokumen Inventory Control)
            </h1>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: '3px 0 0' }}>
              Arsip Berita Acara Hasil Stock Opname, SOP Inventory Control & Divisi Lainnya (Multi PDF / JPEG Tanpa Batas Ukuran)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={exportDaftarExcel} style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '9px 14px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FileSpreadsheet size={15} /> Export Excel ({filteredList.filter(d => selectedIds.includes(d.id)).length})
          </button>
          <button onClick={() => loadData(true)} style={{ background: '#4f46e5', color: '#fff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh Data
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {['Berita Acara SO', 'SOP Inventory Control', 'SOP Divisi Lainnya', 'Berita Acara Lainnya'].map(kat => (
          <button
            key={kat}
            onClick={() => setTabKategori(kat)}
            style={{
              padding: '8px 16px', borderRadius: '8px', border: 'none', fontWeight: '700', fontSize: '13px', cursor: 'pointer',
              background: tabKategori === kat ? '#2563eb' : '#e2e8f0',
              color: tabKategori === kat ? '#fff' : '#334155'
            }}
          >
            {kat}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(310px, 380px) 1fr', gap: '18px', alignItems: 'start' }}>
        <form onSubmit={handleUpload} style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0f172a', margin: '0 0 14px' }}>
            Upload {tabKategori}
          </h3>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
              Judul Dokumen *
            </label>
            <input
              placeholder="Contoh: BA SO BOUTIQUE ALAM SUTERA JAN 2027"
              value={judul}
              onChange={e => handleJudulChange(e.target.value)}
              required
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px' }}
            />
          </div>

          <div style={{ marginBottom: '12px', position: 'relative' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
              Cabang / Toko (Ketik Nama atau Kode Toko)
            </label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0 10px', background: selectedToko ? '#f0fdf4' : '#fff' }}>
              <Search size={14} color={selectedToko ? '#16a34a' : '#94a3b8'} />
              <input
                type="text"
                placeholder="Ketik cari cabang (atau kosongkan utk Umum)..."
                value={searchTokoInput}
                onFocus={() => setShowTokoDropdown(true)}
                onBlur={() => setTimeout(() => setShowTokoDropdown(false), 180)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchTokoInput(val);
                  setShowTokoDropdown(true);
                  if (selectedToko) setSelectedToko('');
                }}
                style={{ width: '100%', padding: '9px 8px', border: 'none', outline: 'none', background: 'transparent', fontSize: '13px', fontWeight: selectedToko ? '700' : '500', color: '#0f172a' }}
              />
              {(searchTokoInput || selectedToko) && (
                <button
                  type="button"
                  onClick={() => pilihCabangDariSearch(null)}
                  title="Hapus pilihan cabang"
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center', padding: '2px' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {showTokoDropdown && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 30, marginTop: '4px', maxHeight: '210px', overflowY: 'auto', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', boxShadow: '0 10px 20px rgba(0,0,0,0.1)' }}>
                <div
                  onMouseDown={() => pilihCabangDariSearch(null)}
                  style={{ padding: '8px 12px', fontSize: '12.5px', color: '#475569', fontStyle: 'italic', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}
                >
                  -- Otomatis Deteksi / Umum (Non-Cabang) --
                </div>
                {cabangFilteredDropdown.length === 0 ? (
                  <div style={{ padding: '10px 12px', fontSize: '12.5px', color: '#94a3b8', textAlign: 'center' }}>
                    Cabang tidak ditemukan
                  </div>
                ) : (
                  cabangFilteredDropdown.map((c, idx) => {
                    const aktif = selectedToko === c.nama_cabang;
                    return (
                      <div
                        key={idx}
                        onMouseDown={() => pilihCabangDariSearch(c)}
                        style={{
                          padding: '8px 12px', fontSize: '12.5px', cursor: 'pointer',
                          fontWeight: aktif ? '700' : '500',
                          background: aktif ? '#eff6ff' : '#fff',
                          color: aktif ? '#1d4ed8' : '#0f172a',
                          borderBottom: '1px solid #f8fafc'
                        }}
                      >
                        {formatLabelToko(c)}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
              Catatan / Keterangan Tambahan
            </label>
            <input
              placeholder="Opsional (misal: Periode 1 / Revisi SOP)"
              value={keterangan}
              onChange={e => setKeterangan(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px' }}
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
              Pilih File PDF / JPEG (Bisa Banyak File) *
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '14px', border: '1.5px dashed #93c5fd', borderRadius: '8px', background: files.length > 0 ? '#eff6ff' : '#f8fafc', cursor: 'pointer', textAlign: 'center' }}>
              <Upload size={20} color="#2563eb" />
              <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#1e3a8a' }}>
                {files.length > 0 ? `${files.length} File Siap Di-Upload` : 'Klik untuk Pilih Multi PDF / JPEG / PNG'}
              </span>
              {files.length > 0 && (
                <span style={{ fontSize: '11px', color: '#3b82f6' }}>
                  {files.map(f => f.name).join(', ')}
                </span>
              )}
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ width: '100%', background: '#2563eb', color: '#fff', border: 'none', padding: '11px', borderRadius: '8px', fontWeight: '700', fontSize: '13.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <Upload size={16} /> {loading ? 'Mengunggah...' : `Upload ${tabKategori}`}
          </button>
        </form>
        <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <input
                type="checkbox"
                checked={isAllChecked}
                onChange={toggleAll}
                title="Ceklis / Hapus Ceklis Semua"
                style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#2563eb' }}
              />
              <h3 style={{ fontSize: '16px', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                Daftar Dokumen ({filteredList.length})
              </h3>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <Search size={14} color="#94a3b8" />
                <input
                  placeholder="Cari judul / cabang..."
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value);
                    setHalaman(1);
                  }}
                  style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12.5px', width: '150px' }}
                />
              </div>

              <select
                value={filterKategori}
                onChange={e => {
                  setFilterKategori(e.target.value);
                  setHalaman(1);
                }}
                style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600', background: '#fff' }}
              >
                <option value="ALL">Semua Kategori</option>
                <option value="Berita Acara SO">Berita Acara SO</option>
                <option value="SOP Inventory Control">SOP Inventory Control</option>
                <option value="SOP Divisi Lainnya">SOP Divisi Lainnya</option>
                <option value="Berita Acara Lainnya">Berita Acara Lainnya</option>
              </select>

              <select
                value={filterCabang}
                onChange={e => {
                  setFilterCabang(e.target.value);
                  setHalaman(1);
                }}
                style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600', background: '#fff', maxWidth: '210px' }}
              >
                <option value="ALL">Semua Cabang ({listCabangFilter.length})</option>
                {listCabangFilter.map((cab, i) => (
                  <option key={i} value={cab}>{cab}</option>
                ))}
              </select>
            </div>
          </div>

          {dataHalamanIni.length === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px', background: '#f8fafc', borderRadius: '8px' }}>
              Belum ada dokumen yang sesuai dengan filter.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {dataHalamanIni.map(item => {
                const namaDok = item.judul || item.title || 'Dokumen';
                const lampiran = parseLampiran(item);
                const checked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
                      padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0',
                      background: checked ? '#f8fafc' : '#fff', flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1, minWidth: '250px' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOne(item.id)}
                        style={{ width: '16px', height: '16px', marginTop: '4px', cursor: 'pointer', accentColor: '#2563eb' }}
                      />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: '800', fontSize: '14px', color: '#0f172a' }}>{namaDok}</span>
                          <span style={{ background: '#e0e7ff', color: '#3730a3', fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px' }}>
                            {item.kategori || 'Dokumen'}
                          </span>
                          {item.nama_toko && item.nama_toko !== '-' && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#dcfce7', color: '#166534', fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px' }}>
                              <Store size={12} /> {item.nama_toko}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                          Diunggah: {formatTanggal(item)} {item.keterangan ? `• ${item.keterangan}` : ''}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      {lampiran.map((f, fIdx) => (
                        <a
                          key={fIdx}
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#2563eb', color: '#fff', padding: '6px 11px', borderRadius: '7px', textDecoration: 'none', fontWeight: '600', fontSize: '12px' }}
                        >
                          <ExternalLink size={13} /> {lampiran.length > 1 ? f.nama.slice(0, 18) : 'Lihat File'}
                        </a>
                      ))}
                      <button
                        onClick={() => hapusDokumen(item.id, namaDok)}
                        title="Hapus Dokumen"
                        style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '7px 9px', borderRadius: '7px', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalHalaman > 1 && (
            <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
              <span>
                Halaman <b>{halamanAman}</b> dari <b>{totalHalaman}</b> (Total {filteredList.length} Dokumen)
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setHalaman((p) => Math.max(1, p - 1))}
                  disabled={halamanAman === 1}
                  style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === 1 ? '#f8fafc' : '#fff', cursor: halamanAman === 1 ? 'not-allowed' : 'pointer', fontWeight: '600' }}
                >
                  ← Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => setHalaman((p) => Math.min(totalHalaman, p + 1))}
                  disabled={halamanAman === totalHalaman}
                  style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === totalHalaman ? '#f8fafc' : '#fff', cursor: halamanAman === totalHalaman ? 'not-allowed' : 'pointer', fontWeight: '600' }}
                >
                  Berikutnya →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
