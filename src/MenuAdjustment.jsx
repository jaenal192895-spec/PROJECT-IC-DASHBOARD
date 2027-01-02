import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from './supabase';
import {
  Upload,
  FileSpreadsheet,
  Download,
  Trash2,
  Store,
  FileText,
  Edit3,
  Check,
  Eye,
  X,
  ExternalLink,
} from 'lucide-react';

export default function MenuAdjustment() {
  const [listCabangTersedia, setListCabangTersedia] = useState([]);
  const [mapJenisSOToko, setMapJenisSOToko] = useState({});
  const [logs, setLogs] = useState([]);
  const [selectedCabang, setSelectedCabang] = useState('');
  const [tglAdjustment, setTglAdjustment] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [statusPengajuan, setStatusPengajuan] = useState('Create');
  const [reason, setReason] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [buktiFiles, setBuktiFiles] = useState([]);
  const [excelRows, setExcelRows] = useState([]);
  const [excelFileName, setExcelFileName] = useState('');
  const [filterCabang, setFilterCabang] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [loading, setLoading] = useState(false);

  const daftarTypeSO = ['Visit SO', 'Self SO'];
  const [filterTypeInput, setFilterTypeInput] = useState([
    'Visit SO',
    'Self SO',
  ]);
  const [filterTypeHist, setFilterTypeHist] = useState([
    'Visit SO',
    'Self SO',
  ]);

  const [isEditingHist, setIsEditingHist] = useState(false);
  const [editTargetCabang, setEditTargetCabang] = useState('');
  const [editStatus, setEditStatus] = useState('Create');
  const [editReason, setEditReason] = useState('');
  const [editActionPlan, setEditActionPlan] = useState('');
  const [editBuktiFiles, setEditBuktiFiles] = useState([]);
  const [editExistingDocs, setEditExistingDocs] = useState([]);

  const [showBuktiModal, setShowBuktiModal] = useState(false);
  const [viewTargetCabang, setViewTargetCabang] = useState('');

  const toggleType = (list, setList, tipe) => {
    if (list.includes(tipe)) {
      setList(list.filter((t) => t !== tipe));
    } else {
      setList([...list, tipe]);
    }
  };

  const parseDokumenList = (rawStr) => {
    if (!rawStr || rawStr === '-') return [];
    return rawStr
      .split('|||')
      .map((entry) => {
        const idx = entry.indexOf(':::');
        if (idx !== -1) {
          return {
            nama: entry.slice(0, idx).trim(),
            url: entry.slice(idx + 3).trim(),
          };
        }
        return { nama: entry.trim(), url: '' };
      })
      .filter((d) => d.nama && d.nama !== '-');
  };

  const serializeDokumenList = (docs) => {
    if (!docs || docs.length === 0) return '-';
    return docs
      .map((d) => (d.url ? `${d.nama}:::${d.url}` : d.nama))
      .join('|||');
  };

  const loadAllData = async () => {
    try {
      const [{ data: jadData }, { data: adjData }] = await Promise.all([
        supabase
          .from('jadwal_so')
          .select('id, kode_toko, nama_toko, status, jenis_so')
          .order('nama_toko', { ascending: true }),
        supabase
          .from('log_adjustment')
          .select('*')
          .order('id', { ascending: false })
          .limit(5000),
      ]);

      const listLogs = adjData || [];
      setLogs(listLogs);

      const cabangSudahAdjSet = new Set(
        listLogs
          .map((l) => (l.cabang || '').trim().toUpperCase())
          .filter(Boolean)
      );

      const mapCab = new Map();
      const lookupJenis = {};

      (jadData || []).forEach((row) => {
        const nama = (row.nama_toko || '').trim();
        const kode =
          row.kode_toko && row.kode_toko !== '-'
            ? row.kode_toko.trim()
            : '';
        const jenisSO = (row.jenis_so || 'Visit SO').trim();
        const keyNama = nama.toUpperCase();

        if (nama) {
          if (!lookupJenis[keyNama]) lookupJenis[keyNama] = new Set();
          lookupJenis[keyNama].add(jenisSO);
        }

        const uniqueKey = `${keyNama}|||${jenisSO}`;
        if (nama && !cabangSudahAdjSet.has(keyNama) && !mapCab.has(uniqueKey)) {
          const baseLabel = kode ? `${kode} - ${nama}` : nama;
          mapCab.set(uniqueKey, {
            id: row.id,
            kode: kode || '-',
            nama,
            label: `${baseLabel} [${jenisSO}]`,
            uniqueKey,
            jenis_so: jenisSO,
          });
        }
      });

      setMapJenisSOToko(lookupJenis);
      setListCabangTersedia(Array.from(mapCab.values()));
    } catch (err) {
      console.error('Gagal memuat data Stock Adjustment:', err.message);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);
  const uploadMultiFileBukti = async (files, cabangNama) => {
    if (!files || files.length === 0) return [];
    const results = [];
    const folderSafe = cabangNama.replace(/[^a-zA-Z0-9]/g, '_');

    const fileToBase64 = (file) =>
      new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });

    for (const file of files) {
      const filePath = `${folderSafe}/${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
      const { error } = await supabase.storage
        .from('bukti-adjustment')
        .upload(filePath, file);

      if (!error) {
        const { data: pub } = supabase.storage
          .from('bukti-adjustment')
          .getPublicUrl(filePath);
        results.push({ nama: file.name, url: pub.publicUrl });
      } else {
        const dataUrl = await fileToBase64(file);
        results.push({ nama: file.name, url: dataUrl || '' });
      }
    }
    return results;
  };

  const bukaUrlDiTabBaru = (url) => {
    if (!url) return;
    if (url.startsWith('data:')) {
      try {
        const [header, base64Data] = url.split(',');
        const mimeMatch = header.match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
        const binary = atob(base64Data);
        const array = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          array[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([array], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
      } catch (err) {
        console.error('Gagal membuka file:', err);
      }
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const parseAngkaNullable = (val) => {
    if (val === undefined || val === null || String(val).trim() === '') {
      return null;
    }
    if (typeof val === 'number') return val;
    const num = Number(
      String(val).trim().replace(/\./g, '').replace(/,/g, '.')
    );
    return isNaN(num) ? null : num;
  };

  const handleExcelUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!selectedCabang) {
      alert('Pilih Nama Cabang (Terjadwal SO) terlebih dahulu!');
      e.target.value = null;
      return;
    }

    setExcelFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const workbook = XLSX.read(evt.target.result, { type: 'binary' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      const parsed = rawJson
        .filter((r) => Object.values(r).some((v) => String(v).trim() !== ''))
        .map((rawRow) => {
          const item = {};
          Object.keys(rawRow).forEach((k) => {
            item[k.trim().toLowerCase()] = rawRow[k];
          });

          const getVal = (...keys) => {
            for (const k of keys) {
              if (item[k] !== undefined && String(item[k]).trim() !== '') {
                return item[k];
              }
            }
            return '';
          };

          const stokSaatIni = parseAngkaNullable(
            getVal('stok saat ini', 'stock', 'system', 'qty system')
          );
          const qtyAdj =
            parseAngkaNullable(
              getVal('qty adjustment', 'adjustment', 'adj', 'diff', 'selisih')
            ) ?? 0;
          const qtyFinal = parseAngkaNullable(
            getVal('qty final', 'final', 'actual')
          );

          return {
            nama_barang: String(
              getVal('nama barang', 'product name', 'deskripsi') || '-'
            ).trim(),
            barcode: String(
              getVal('barcode', 'kode barang', 'sku') || '-'
            ).trim(),
            size: String(getVal('size', 'ukuran') || '-').trim(),
            tahun_prod: String(
              getVal('tahun prod', 'tahun produksi', 'thn', 'tahun') || '-'
            ).trim(),
            stok_saat_ini: stokSaatIni,
            qty_adjustment: qtyAdj,
            qty_final: qtyFinal,
          };
        });

      setExcelRows(parsed);
    };
    reader.readAsBinaryString(file);
  };

  const handleSimpanAdjustment = async (e) => {
    e.preventDefault();
    if (!selectedCabang || excelRows.length === 0) {
      alert('Pilih Nama Cabang dan upload file Excel terlebih dahulu!');
      return;
    }

    setLoading(true);
    const nowTime = new Date()
      .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      .replace('.', ':');
    const [yyyy, mm, dd] = tglAdjustment.split('-');
    const formattedTgl =
      dd && mm && yyyy
        ? `${dd}/${mm}/${yyyy} ${nowTime}`
        : `${tglAdjustment} ${nowTime}`;

    const uploadedDocs = await uploadMultiFileBukti(buktiFiles, selectedCabang);
    const namaBukti = serializeDokumenList(uploadedDocs);

    const payload = excelRows.map((row) => ({
      tanggal_upload: formattedTgl,
      cabang: selectedCabang,
      nama_barang: row.nama_barang,
      barcode: row.barcode,
      size: row.size,
      tahun_prod: row.tahun_prod,
      stok_saat_ini: row.stok_saat_ini,
      qty_adjustment: row.qty_adjustment,
      qty_final: row.qty_final,
      status: statusPengajuan,
      reason: reason || '-',
      action_plan: actionPlan || '-',
      bukti_temuan: namaBukti,
    }));

    const { error } = await supabase.from('log_adjustment').insert(payload);
    if (!error) {
      alert(
        `Berhasil menyimpan ${payload.length} SKU Stock Adjustment untuk ${selectedCabang}!`
      );
      setSelectedCabang('');
      setExcelRows([]);
      setExcelFileName('');
      setReason('');
      setActionPlan('');
      setBuktiFiles([]);
      await loadAllData();
    } else {
      alert('Gagal menyimpan Stock Adjustment: ' + error.message);
    }
    setLoading(false);
  };
  const handleHapusCabangAdj = async () => {
    const target =
      filterCabang !== 'ALL'
        ? filterCabang
        : logs.length > 0
        ? logs[0].cabang
        : '';
    if (!target) {
      alert(
        'Pilih cabang pada filter Historical Stock Adjustment yang ingin dihapus.'
      );
      return;
    }
    if (!window.confirm(`Hapus semua riwayat Stock Adjustment untuk "${target}"?`)) {
      return;
    }

    setLoading(true);
    const { error } = await supabase
      .from('log_adjustment')
      .delete()
      .eq('cabang', target);
    if (!error) {
      setFilterCabang('ALL');
      setIsEditingHist(false);
      await loadAllData();
      alert(`Data "${target}" berhasil dihapus.`);
    } else {
      alert('Gagal menghapus: ' + error.message);
    }
    setLoading(false);
  };

  const mulaiRevisiHistorical = (namaCabangManual) => {
    const target =
      namaCabangManual ||
      (filterCabang !== 'ALL'
        ? filterCabang
        : cabangUnikLogs.length > 0
        ? cabangUnikLogs[0]
        : '');
    if (!target) return;

    const sampleRow = logs.find((l) => (l.cabang || '').trim() === target);
    setEditTargetCabang(target);
    setEditStatus(sampleRow?.status || 'Create');
    setEditReason(
      sampleRow?.reason && sampleRow.reason !== '-' ? sampleRow.reason : ''
    );
    setEditActionPlan(
      sampleRow?.action_plan && sampleRow.action_plan !== '-'
        ? sampleRow.action_plan
        : ''
    );
    setEditExistingDocs(parseDokumenList(sampleRow?.bukti_temuan));
    setEditBuktiFiles([]);
    setIsEditingHist(true);
  };

  const hapusDokumenLamaSaatEdit = (indexToRemove) => {
    setEditExistingDocs((prev) =>
      prev.filter((_, idx) => idx !== indexToRemove)
    );
  };

  const simpanRevisiHistorical = async () => {
    if (!editTargetCabang) return;
    setLoading(true);
    const uploadedBaru = await uploadMultiFileBukti(
      editBuktiFiles,
      editTargetCabang
    );
    const gabunganDocs = [...editExistingDocs, ...uploadedBaru];
    const buktiFinalStr = serializeDokumenList(gabunganDocs);

    const { error } = await supabase
      .from('log_adjustment')
      .update({
        status: editStatus,
        reason: editReason.trim() || '-',
        action_plan: editActionPlan.trim() || '-',
        bukti_temuan: buktiFinalStr,
      })
      .eq('cabang', editTargetCabang);

    if (!error) {
      alert(`Perubahan revisi untuk "${editTargetCabang}" berhasil disimpan!`);
      setIsEditingHist(false);
      await loadAllData();
    } else {
      alert('Gagal menyimpan revisi: ' + error.message);
    }
    setLoading(false);
  };

  const bukaModalBukti = () => {
    const target =
      filterCabang !== 'ALL'
        ? filterCabang
        : cabangUnikLogs.length > 0
        ? cabangUnikLogs[0]
        : '';
    setViewTargetCabang(target);
    setShowBuktiModal(true);
  };

  const handleDownloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        'Nama Barang': 'D. LUCIANA 58 NERO',
        Barcode: '34940013923820',
        Size: '39',
        'Tahun Prod': '2302',
        'Stok Saat Ini': 10,
        'Qty Adjustment': -1,
        'Qty Final': 9,
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Adjustment');
    XLSX.writeFile(wb, 'Template_Stock_Adjustment.xlsx');
  };

  const handleExportExcel = () => {
    if (logsFiltered.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(logsFiltered);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Historical_Adjustment');
    XLSX.writeFile(wb, `Stock_Adjustment_${tglAdjustment}.xlsx`);
  };

  // Filter daftar cabang tersedia berdasarkan ceklis Type SO Input
  const listCabangTersediaFiltered = listCabangTersedia.filter((cab) =>
    filterTypeInput.includes(cab.jenis_so)
  );

  // Filter logs historical berdasarkan ceklis Type SO Historical terlebih dahulu
  const logsByTypeHist = logs.filter((item) => {
    const jenisSet =
      mapJenisSOToko[(item.cabang || '').trim().toUpperCase()];
    return jenisSet
      ? filterTypeHist.some((t) => jenisSet.has(t))
      : filterTypeHist.includes('Visit SO');
  });

  const cabangUnikLogs = Array.from(
    new Set(logsByTypeHist.map((l) => (l.cabang || '').trim()).filter(Boolean))
  );
  const statusUnikLogs = Array.from(
    new Set(logsByTypeHist.map((l) => (l.status || '').trim()).filter(Boolean))
  );

  const logsFiltered = logsByTypeHist.filter((item) => {
    const matchCab =
      filterCabang === 'ALL' || (item.cabang || '').trim() === filterCabang;
    const matchStat =
      filterStatus === 'ALL' || (item.status || '').trim() === filterStatus;
    return matchCab && matchStat;
  });

  const totalQtyAdjustment = logsFiltered.reduce(
    (sum, r) => sum + Number(r.qty_adjustment || 0),
    0
  );
  const totalStokSaatIni = logsFiltered.reduce(
    (sum, r) => sum + Number(r.stok_saat_ini || 0),
    0
  );
  const totalQtyFinal = logsFiltered.reduce(
    (sum, r) => sum + Number(r.qty_final || 0),
    0
  );
  const adaNilaiStok = logsFiltered.some(
    (r) => r.stok_saat_ini !== null && r.stok_saat_ini !== undefined
  );
  const adaNilaiFinal = logsFiltered.some(
    (r) => r.qty_final !== null && r.qty_final !== undefined
  );

  const jumlahCabangTerfilter = new Set(
    logsFiltered
      .map((r) => (r.cabang || '').trim().toUpperCase())
      .filter(Boolean)
  ).size;
  const rataRataPerCabang =
    jumlahCabangTerfilter > 0
      ? (totalQtyAdjustment / jumlahCabangTerfilter).toFixed(1)
      : '0.0';
  const rataRataPerSKU =
    logsFiltered.length > 0
      ? (totalQtyAdjustment / logsFiltered.length).toFixed(2)
      : '0.00';

  const sampleViewRow = logs.find(
    (l) => (l.cabang || '').trim() === viewTargetCabang
  );
  const daftarFileBukti = parseDokumenList(sampleViewRow?.bukti_temuan);

  return (
    <div
      style={{
        padding: '24px',
        fontFamily: 'Inter, system-ui, sans-serif',
        color: '#0f172a',
        backgroundColor: '#f8fafc',
        minHeight: '100vh',
      }}
    >
      <h1 style={{ fontSize: '20px', fontWeight: '700', margin: '0 0 18px 0' }}>
        Dashboard Inventory Control 2027
      </h1>

      <form
        onSubmit={handleSimpanAdjustment}
        style={{
          backgroundColor: '#fff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '18px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '12px',
          }}
        >
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '700', margin: '0 0 3px 0' }}>
              Input & Pengajuan Stock Adjustment
            </h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
              Pilih Nama Cabang (Terjadwal SO), upload Excel Adjustment, lampirkan multi-file JPEG/PDF, lalu isi Reason & Action Plan
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={logsFiltered.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '6px',
                border: '1px solid #bfdbfe',
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              <Download size={14} /> Export Excel
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '6px',
                border: '1px solid #bbf7d0',
                backgroundColor: '#f0fdf4',
                color: '#15803d',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              <FileSpreadsheet size={14} /> Download Template Excel
            </button>
          </div>
        </div>

        {/* Ceklis Filter Type SO untuk Pilihan Cabang */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            background: '#f8fafc',
            padding: '7px 12px',
            borderRadius: '7px',
            border: '1px solid #e2e8f0',
            fontSize: '12.5px',
            marginBottom: '12px',
          }}
        >
          <span style={{ fontWeight: '700', color: '#475569' }}>
            Filter Type Pilihan Cabang:
          </span>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              cursor: 'pointer',
              fontWeight: '600',
              color: '#0f172a',
            }}
          >
            <input
              type="checkbox"
              checked={filterTypeInput.length === daftarTypeSO.length}
              onChange={(e) => {
                setFilterTypeInput(e.target.checked ? [...daftarTypeSO] : []);
                setSelectedCabang('');
              }}
              style={{ cursor: 'pointer' }}
            />
            <span>Semua Type</span>
          </label>
          {daftarTypeSO.map((tipe) => (
            <label
              key={tipe}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
                color: '#334155',
              }}
            >
              <input
                type="checkbox"
                checked={filterTypeInput.includes(tipe)}
                onChange={() => {
                  toggleType(filterTypeInput, setFilterTypeInput, tipe);
                  setSelectedCabang('');
                }}
                style={{ cursor: 'pointer' }}
              />
              <span>{tipe}</span>
            </label>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.4fr 1fr 1fr 1.2fr 1.1fr',
            gap: '10px',
            marginBottom: '12px',
          }}
        >
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '11.5px',
                fontWeight: '600',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              Nama Cabang (Terjadwal SO) *
            </label>
            <select
              value={selectedCabang}
              onChange={(e) => setSelectedCabang(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                backgroundColor: '#fff',
              }}
            >
              <option value="">
                -- Pilih Nama Cabang ({listCabangTersediaFiltered.length} Tersedia) --
              </option>
              {listCabangTersediaFiltered.map((cab) => (
                <option key={cab.uniqueKey} value={cab.nama}>
                  {cab.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '11.5px',
                fontWeight: '600',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              Tanggal Adjustment
            </label>
            <input
              type="date"
              value={tglAdjustment}
              onChange={(e) => setTglAdjustment(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
              }}
            />
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '11.5px',
                fontWeight: '600',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              Status Pengajuan
            </label>
            <select
              value={statusPengajuan}
              onChange={(e) => setStatusPengajuan(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                backgroundColor: '#fff',
              }}
            >
              <option value="Create">Create</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
            </select>
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '11.5px',
                fontWeight: '600',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              Bukti Temuan (Multi JPEG/PDF)
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                fontSize: '12.5px',
                cursor: 'pointer',
                color: '#334155',
              }}
            >
              <FileText size={14} />
              {buktiFiles.length > 0
                ? `${buktiFiles.length} File Dipilih`
                : 'Pilih Multi JPEG / PDF'}
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => setBuktiFiles(Array.from(e.target.files))}
                style={{ display: 'none' }}
              />
            </label>
          </div>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '11.5px',
                fontWeight: '600',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              File Excel Adjustment *
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 10px',
                borderRadius: '6px',
                backgroundColor: selectedCabang ? '#16a34a' : '#94a3b8',
                color: '#fff',
                fontSize: '12.5px',
                fontWeight: '600',
                cursor: selectedCabang ? 'pointer' : 'not-allowed',
              }}
            >
              <Upload size={14} />
              {excelRows.length > 0
                ? `${excelRows.length} SKU Siap`
                : 'Upload Excel'}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelUpload}
                disabled={!selectedCabang}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '11.5px',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              <span style={{ fontWeight: '600' }}>
                Reason / Akar Masalah (Root Cause)
              </span>
              <span>{reason.length} / max 10.000 text</span>
            </div>
            <textarea
              rows={2}
              maxLength={10000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Tuliskan alasan/penyebab selisih..."
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                resize: 'vertical',
              }}
            />
          </div>
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '11.5px',
                color: '#475569',
                marginBottom: '4px',
              }}
            >
              <span style={{ fontWeight: '600' }}>
                Action Plan (Improvement)
              </span>
              <span>{actionPlan.length} / max 10.000 text</span>
            </div>
            <textarea
              rows={2}
              maxLength={10000}
              value={actionPlan}
              onChange={(e) => setActionPlan(e.target.value)}
              placeholder="Tuliskan langkah perbaikan..."
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '12.5px',
                resize: 'vertical',
              }}
            />
          </div>
        </div>

        {excelRows.length > 0 && (
          <div
            style={{
              marginTop: '12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#f0fdf4',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid #bbf7d0',
            }}
          >
            <span
              style={{
                fontSize: '12.5px',
                color: '#166534',
                fontWeight: '600',
              }}
            >
              File terbaca: {excelFileName} ({excelRows.length} SKU siap disimpan untuk {selectedCabang})
            </span>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '7px 16px',
                backgroundColor: '#16a34a',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                fontSize: '12.5px',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              {loading ? 'Menyimpan...' : 'Simpan Pengajuan Adjustment'}
            </button>
          </div>
        )}
      </form>
      <div
        style={{
          backgroundColor: '#fff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '12px 18px',
          marginBottom: '16px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                fontWeight: '700',
                color: '#1e293b',
              }}
            >
              <Store size={15} color="#2563eb" /> Historical Stock Adjustment:
            </span>
            <select
              value={filterCabang}
              onChange={(e) => {
                setFilterCabang(e.target.value);
                setIsEditingHist(false);
              }}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontWeight: '600',
              }}
            >
              <option value="ALL">
                Semua Cabang ({cabangUnikLogs.length} Toko)
              </option>
              {cabangUnikLogs.map((cab, i) => (
                <option key={i} value={cab}>
                  {cab}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontWeight: '600',
              }}
            >
              <option value="ALL">Semua Status</option>
              {statusUnikLogs.map((st, i) => (
                <option key={i} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#f8fafc',
                padding: '5px 10px',
                borderRadius: '7px',
                border: '1px solid #e2e8f0',
                fontSize: '12.5px',
              }}
            >
              <span style={{ fontWeight: '700', color: '#475569' }}>
                Type SO:
              </span>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  color: '#0f172a',
                }}
              >
                <input
                  type="checkbox"
                  checked={filterTypeHist.length === daftarTypeSO.length}
                  onChange={(e) => {
                    setFilterTypeHist(
                      e.target.checked ? [...daftarTypeSO] : []
                    );
                    setFilterCabang('ALL');
                  }}
                  style={{ cursor: 'pointer' }}
                />
                <span>Semua Type</span>
              </label>
              {daftarTypeSO.map((tipe) => (
                <label
                  key={tipe}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: 'pointer',
                    color: '#334155',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={filterTypeHist.includes(tipe)}
                    onChange={() => {
                      toggleType(filterTypeHist, setFilterTypeHist, tipe);
                      setFilterCabang('ALL');
                    }}
                    style={{ cursor: 'pointer' }}
                  />
                  <span>{tipe}</span>
                </label>
              ))}
            </div>
          </div>

          {logsFiltered.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={bukaModalBukti}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #bfdbfe',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                <Eye size={13} /> Bukti / Temuan
              </button>
              <button
                type="button"
                onClick={() => mulaiRevisiHistorical()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #fde68a',
                  backgroundColor: '#fffbeb',
                  color: '#b45309',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                <Edit3 size={13} /> Revisi / Edit Data
              </button>
              <button
                type="button"
                onClick={handleHapusCabangAdj}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  color: '#dc2626',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={13} /> Hapus Data Cabang Ini
              </button>
            </div>
          )}
        </div>
        {isEditingHist && (
          <div
            style={{
              marginTop: '14px',
              borderTop: '1px dashed #cbd5e1',
              backgroundColor: '#fffbeb',
              padding: '14px',
              borderRadius: '8px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '10px',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: '700',
                  color: '#92400e',
                }}
              >
                Mode Revisi / Edit: {editTargetCabang}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select
                  value={editTargetCabang}
                  onChange={(e) => mulaiRevisiHistorical(e.target.value)}
                  style={{
                    padding: '5px 8px',
                    borderRadius: '6px',
                    border: '1px solid #fcd34d',
                    fontSize: '12px',
                    backgroundColor: '#fff',
                  }}
                >
                  {cabangUnikLogs.map((cab, i) => (
                    <option key={i} value={cab}>
                      {cab}
                    </option>
                  ))}
                </select>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  style={{
                    padding: '5px 8px',
                    borderRadius: '6px',
                    border: '1px solid #fcd34d',
                    fontSize: '12px',
                    fontWeight: '600',
                    backgroundColor: '#fff',
                  }}
                >
                  <option value="Create">Create</option>
                  <option value="Pending Approval">Pending Approval</option>
                  <option value="Approved">Approved</option>
                </select>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '11.5px',
                    fontWeight: '600',
                    color: '#78350f',
                    marginBottom: '4px',
                  }}
                >
                  Revisi Reason / Root Cause
                </label>
                <textarea
                  rows={2}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Revisi reason..."
                  style={{
                    width: '100%',
                    padding: '7px',
                    borderRadius: '6px',
                    border: '1px solid #fcd34d',
                    fontSize: '12.5px',
                  }}
                />
              </div>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '11.5px',
                    fontWeight: '600',
                    color: '#78350f',
                    marginBottom: '4px',
                  }}
                >
                  Revisi Action Plan
                </label>
                <textarea
                  rows={2}
                  value={editActionPlan}
                  onChange={(e) => setEditActionPlan(e.target.value)}
                  placeholder="Revisi action plan..."
                  style={{
                    width: '100%',
                    padding: '7px',
                    borderRadius: '6px',
                    border: '1px solid #fcd34d',
                    fontSize: '12.5px',
                  }}
                />
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#fff',
                border: '1px solid #fde68a',
                borderRadius: '8px',
                padding: '10px 12px',
                marginBottom: '12px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: '700',
                    color: '#78350f',
                  }}
                >
                  Dokumen Bukti Temuan ({editExistingDocs.length} Tersimpan):
                </span>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    backgroundColor: '#2563eb',
                    color: '#fff',
                    fontSize: '11.5px',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  <Upload size={13} />
                  {editBuktiFiles.length > 0
                    ? `${editBuktiFiles.length} Dokumen Baru Dipilih`
                    : 'Pilih Dokumen Upload Baru (JPEG/PDF)'}
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) =>
                      setEditBuktiFiles(Array.from(e.target.files))
                    }
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
              {editExistingDocs.length === 0 ? (
                <div
                  style={{
                    fontSize: '11.5px',
                    color: '#64748b',
                    fontStyle: 'italic',
                  }}
                >
                  Tidak ada dokumen tersimpan. Silakan pilih dokumen baru di tombol biru sebelah kanan.
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  {editExistingDocs.map((doc, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        backgroundColor: '#f8fafc',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '12px',
                          color: '#0f172a',
                          fontWeight: '600',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <FileText size={13} color="#2563eb" /> {doc.nama}
                      </span>
                      <button
                        type="button"
                        onClick={() => hapusDokumenLamaSaatEdit(idx)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          borderRadius: '5px',
                          border: '1px solid #fecaca',
                          backgroundColor: '#fef2f2',
                          color: '#dc2626',
                          fontSize: '11px',
                          fontWeight: '700',
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={12} /> Hapus Dokumen
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
              }}
            >
              <button
                type="button"
                onClick={() => setIsEditingHist(false)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#fff',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={simpanRevisiHistorical}
                disabled={loading}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 14px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: '#16a34a',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                <Check size={14} />{' '}
                {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        )}
      </div>

      {showBuktiModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#fff',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '88vh',
              overflowY: 'auto',
              padding: '22px',
              boxShadow: '0 20px 35px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #e2e8f0',
                paddingBottom: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '16px',
                    fontWeight: '800',
                    color: '#0f172a',
                  }}
                >
                  Detail Bukti / Temuan & Root Cause
                </h3>
                <p
                  style={{
                    margin: '2px 0 0 0',
                    fontSize: '12px',
                    color: '#64748b',
                  }}
                >
                  Pilih cabang untuk melihat lampiran bukti dan catatan pengajuan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBuktiModal(false)}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px',
                  cursor: 'pointer',
                  color: '#475569',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '11.5px',
                  fontWeight: '700',
                  color: '#475569',
                  marginBottom: '4px',
                }}
              >
                Cabang:
              </label>
              <select
                value={viewTargetCabang}
                onChange={(e) => setViewTargetCabang(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                  fontWeight: '700',
                }}
              >
                {cabangUnikLogs.map((cab, i) => (
                  <option key={i} value={cab}>
                    {cab}
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color: '#2563eb',
                    marginBottom: '4px',
                  }}
                >
                  REASON / ROOT CAUSE
                </div>
                <div
                  style={{
                    fontSize: '12.5px',
                    color: '#1e293b',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {sampleViewRow?.reason || '-'}
                </div>
              </div>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '12px',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color: '#16a34a',
                    marginBottom: '4px',
                  }}
                >
                  ACTION PLAN
                </div>
                <div
                  style={{
                    fontSize: '12.5px',
                    color: '#1e293b',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {sampleViewRow?.action_plan || '-'}
                </div>
              </div>
            </div>

            <div
              style={{
                fontSize: '12px',
                fontWeight: '700',
                color: '#334155',
                marginBottom: '8px',
              }}
            >
              Lampiran Bukti Temuan ({daftarFileBukti.length} File):
            </div>
            {daftarFileBukti.length === 0 ? (
              <div
                style={{
                  padding: '16px',
                  backgroundColor: '#f8fafc',
                  borderRadius: '8px',
                  textAlign: 'center',
                  fontSize: '12.5px',
                  color: '#64748b',
                }}
              >
                Belum ada file bukti JPEG/PDF untuk cabang ini. Gunakan tombol Revisi / Edit Data untuk menambahkan lampiran.
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                {daftarFileBukti.map((f, i) => {
                  const isImage =
                    /\.(jpg|jpeg|png|webp)$/i.test(f.nama) ||
                    f.url.startsWith('data:image/');
                  return (
                    <div
                      key={i}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '10px',
                        backgroundColor: '#f8fafc',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '12.5px',
                            fontWeight: '600',
                            color: '#0f172a',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <FileText size={14} color="#2563eb" /> {f.nama}
                        </span>
                        {f.url ? (
                          <button
                            type="button"
                            onClick={() => bukaUrlDiTabBaru(f.url)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '12px',
                              fontWeight: '700',
                              color: '#2563eb',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                            }}
                          >
                            Buka File <ExternalLink size={13} />
                          </button>
                        ) : (
                          <span
                            style={{
                              fontSize: '11px',
                              color: '#d97706',
                              fontWeight: '600',
                            }}
                          >
                            (Silakan upload ulang via Revisi / Edit Data)
                          </span>
                        )}
                      </div>
                      {f.url && isImage && (
                        <img
                          src={f.url}
                          alt={f.nama}
                          onClick={() => bukaUrlDiTabBaru(f.url)}
                          style={{
                            marginTop: '8px',
                            maxHeight: '240px',
                            width: '100%',
                            objectFit: 'contain',
                            borderRadius: '6px',
                            backgroundColor: '#fff',
                            cursor: 'pointer',
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      <div
        style={{
          backgroundColor: '#fff',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          padding: '16px',
          overflowX: 'auto',
          boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        }}
      >
        <div style={{ minWidth: '980px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                '135px 1.8fr 130px 60px 85px 90px 100px 85px 125px',
              backgroundColor: '#eff6ff',
              padding: '10px 14px',
              fontSize: '12px',
              fontWeight: '700',
              color: '#1e3a8a',
              borderRadius: '8px 8px 0 0',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div style={{ gridColumn: '1 / 4' }}>
              <span
                style={{
                  backgroundColor: '#dbeafe',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  color: '#1e40af',
                  display: 'inline-block',
                }}
              >
                Average:{' '}
                {Number(rataRataPerCabang) > 0
                  ? `+${rataRataPerCabang}`
                  : rataRataPerCabang}{' '}
                / Branch ({rataRataPerSKU} / SKU)
              </span>
            </div>
            <div
              style={{
                gridColumn: '4 / 6',
                textAlign: 'right',
                paddingRight: '6px',
              }}
            >
              SUBTOTAL ({logsFiltered.length} SKU):
            </div>
            <div style={{ textAlign: 'center', color: '#64748b' }}>
              {adaNilaiStok ? totalStokSaatIni : '-'}
            </div>
            <div
              style={{
                textAlign: 'center',
                color: totalQtyAdjustment < 0 ? '#dc2626' : '#16a34a',
                fontWeight: '800',
                fontSize: '13px',
              }}
            >
              {totalQtyAdjustment > 0
                ? `+${totalQtyAdjustment}`
                : totalQtyAdjustment}
            </div>
            <div style={{ textAlign: 'center', color: '#64748b' }}>
              {adaNilaiFinal ? totalQtyFinal : '-'}
            </div>
            <div></div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                '135px 1.8fr 130px 60px 85px 90px 100px 85px 125px',
              backgroundColor: '#1e3a8a',
              color: '#fff',
              padding: '11px 14px',
              fontSize: '12px',
              fontWeight: '700',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <div>Tanggal Upload</div>
            <div>Nama Barang</div>
            <div style={{ textAlign: 'center' }}>Barcode</div>
            <div style={{ textAlign: 'center' }}>Size</div>
            <div style={{ textAlign: 'center' }}>Tahun Prod</div>
            <div style={{ textAlign: 'center' }}>Stok Saat Ini</div>
            <div style={{ textAlign: 'center' }}>Qty Adjustment</div>
            <div style={{ textAlign: 'center' }}>Qty Final</div>
            <div style={{ textAlign: 'center' }}>Status</div>
          </div>

          {logsFiltered.length === 0 ? (
            <div
              style={{
                padding: '28px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '13px',
              }}
            >
              Belum ada data Stock Adjustment. Pilih cabang dan upload Excel di form atas.
            </div>
          ) : (
            logsFiltered.map((row, idx) => {
              const adj = Number(row.qty_adjustment || 0);
              const isApproved = row.status === 'Approved';
              const isPending = row.status === 'Pending Approval';
              const badgeBg = isApproved
                ? '#dcfce7'
                : isPending
                ? '#fef3c7'
                : '#f1f5f9';
              const badgeText = isApproved
                ? '#166534'
                : isPending
                ? '#92400e'
                : '#334155';
              return (
                <div
                  key={row.id || idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      '135px 1.8fr 130px 60px 85px 90px 100px 85px 125px',
                    padding: '11px 14px',
                    borderBottom: '1px solid #e2e8f0',
                    backgroundColor: idx % 2 === 1 ? '#f8fafc' : '#ffffff',
                    fontSize: '12.5px',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      color: '#475569',
                      fontSize: '12px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.tanggal_upload || '-'}
                  </div>
                  <div style={{ paddingRight: '8px' }}>
                    <div
                      style={{
                        fontWeight: '700',
                        color: '#0f172a',
                        lineHeight: '1.3',
                      }}
                    >
                      {row.nama_barang}
                    </div>
                    <div
                      style={{
                        fontSize: '10.5px',
                        color: '#64748b',
                        textTransform: 'uppercase',
                        marginTop: '2px',
                        letterSpacing: '0.3px',
                      }}
                    >
                      {row.cabang}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: 'center',
                      color: '#334155',
                      fontFamily: 'monospace',
                      fontSize: '12px',
                    }}
                  >
                    {row.barcode || '-'}
                  </div>
                  <div
                    style={{
                      textAlign: 'center',
                      color: '#334155',
                      fontWeight: '600',
                    }}
                  >
                    {row.size || '-'}
                  </div>
                  <div style={{ textAlign: 'center', color: '#475569' }}>
                    {row.tahun_prod || '-'}
                  </div>
                  <div style={{ textAlign: 'center', color: '#475569' }}>
                    {row.stok_saat_ini ?? '-'}
                  </div>
                  <div
                    style={{
                      textAlign: 'center',
                      fontWeight: '800',
                      fontSize: '13px',
                      color:
                        adj < 0 ? '#dc2626' : adj > 0 ? '#16a34a' : '#334155',
                    }}
                  >
                    {adj > 0 ? `+${adj}` : adj}
                  </div>
                  <div style={{ textAlign: 'center', color: '#475569' }}>
                    {row.qty_final ?? '-'}
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        whiteSpace: 'nowrap',
                        padding: '4px 10px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: '700',
                        backgroundColor: badgeBg,
                        color: badgeText,
                      }}
                    >
                      {row.status || 'Create'}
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
