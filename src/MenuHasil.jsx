import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from './supabase';
import { getCache, setCache, clearCache, fetchAllRows } from './dataCache';

export default function MenuHasil() {
  const [listTokoPlan, setListTokoPlan] = useState([]);
  const [mapJenisSOToko, setMapJenisSOToko] = useState({});
  const [selectedToko, setSelectedToko] = useState('');
  const [tanggalSO, setTanggalSO] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [dataTampil, setDataTampil] = useState(
    () => getCache('hasil_so_norm') || []
  );
  const [filterCabangUpload, setFilterCabangUpload] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterSelisih, setFilterSelisih] = useState('ALL');
  const [halaman, setHalaman] = useState(1);
  const perHalaman = 100;
  const [loading, setLoading] = useState(false);

  const daftarTypeSO = ['Visit SO', 'Self SO'];
  const [filterTypeInput, setFilterTypeInput] = useState([
    'Visit SO',
    'Self SO',
  ]);
  const [filterTypeDetail, setFilterTypeDetail] = useState([
    'Visit SO',
    'Self SO',
  ]);

  const normalizeRows = (rows) =>
    (rows || []).map((row) => {
      const actual = Number(
        row.actual ?? row.qty_actual ?? row.qty_fisik ?? 0
      );
      const system = Number(
        row.system ?? row.qty_system ?? row.qty_sistem ?? 0
      );
      const value = Number(row.value ?? row.harga ?? 0);
      const diff =
        row.diff !== undefined && row.diff !== null
          ? Number(row.diff)
          : actual - system;
      const diffVal =
        row.diff_value !== undefined && row.diff_value !== null
          ? Number(row.diff_value)
          : diff * value;
      const loc = (
        row.location ||
        row.nama_toko ||
        row.cabang ||
        row.store_name ||
        ''
      ).trim();

      return {
        id: row.id,
        tgl_upload: row.tgl_upload || row.tanggal_so || row.tanggal || '-',
        location: loc || '-',
        kode_toko: row.kode_toko || row.store_code || '-',
        jenis_so: (row.jenis_so || '').trim(),
        barcode: row.barcode || row.kode_barang || row.sku || '-',
        product_name:
          row.product_name || row.nama_barang || row.item_name || '-',
        thn: row.thn || row.tahun_produksi || row.tahun || '-',
        size: row.size || '-',
        value,
        type_kode: row.type_kode || row.type || '-',
        category: row.category || row.kategori || '-',
        actual,
        system,
        diff,
        diff_value: diffVal,
      };
    });

  const prosesJadwalKeState = (dataJadwal, normalizedHasil) => {
    const mapPlan = new Map();
    const lookupJenis = {};
    const sudahUploadKeys = new Set();
    const sudahUploadNamaOnly = new Set();

    (normalizedHasil || []).forEach((h) => {
      const locKey = (h.location || '').trim().toUpperCase();
      if (!locKey || locKey === '-') return;
      if (h.jenis_so) {
        sudahUploadKeys.add(`${locKey}|||${h.jenis_so.toUpperCase()}`);
      } else {
        sudahUploadNamaOnly.add(locKey);
      }
    });

    (dataJadwal || []).forEach((row) => {
      const kode =
        row.kode_toko && row.kode_toko !== '-' ? row.kode_toko.trim() : '';
      const nama = (row.nama_toko || '').trim();
      const status = (row.status || '').trim().toLowerCase();
      const jenisSO = (row.jenis_so || 'Visit SO').trim();

      if (nama) {
        const keyNama = nama.toUpperCase();
        if (!lookupJenis[keyNama]) lookupJenis[keyNama] = new Set();
        lookupJenis[keyNama].add(jenisSO);

        const sudahAda =
          sudahUploadKeys.has(`${keyNama}|||${jenisSO.toUpperCase()}`) ||
          sudahUploadNamaOnly.has(keyNama);

        if (!sudahAda && (status === 'planned' || status === 'plan')) {
          const baseLabel = kode ? `${kode} - ${nama}` : nama;
          const uniqueKey = `${baseLabel}|||${jenisSO}`;
          if (!mapPlan.has(uniqueKey)) {
            mapPlan.set(uniqueKey, {
              id: row.id,
              kode: kode || '-',
              nama,
              label: baseLabel,
              uniqueKey,
              jenis_so: jenisSO,
            });
          }
        }
      }
    });

    setMapJenisSOToko(lookupJenis);
    setListTokoPlan(Array.from(mapPlan.values()));
  };

  const muatSemuaData = async (forceRefresh = false) => {
    try {
      if (
        !forceRefresh &&
        getCache('jadwal_so') &&
        getCache('hasil_so_norm')
      ) {
        const norm = getCache('hasil_so_norm');
        setDataTampil(norm);
        prosesJadwalKeState(getCache('jadwal_so'), norm);
        return;
      }

      const [{ data: dataJadwal }, dataHasil] = await Promise.all([
        supabase
          .from('jadwal_so')
          .select('*')
          .order('nama_toko', { ascending: true }),
        fetchAllRows(supabase, 'hasil_so', '*', 'id', false),
      ]);

      const jList = dataJadwal || [];
      const normalized = normalizeRows(dataHasil);
      setCache('jadwal_so', jList);
      setCache('hasil_so', dataHasil || []);
      setCache('hasil_so_norm', normalized);
      setDataTampil(normalized);
      prosesJadwalKeState(jList, normalized);
    } catch (err) {
      console.error('Gagal memuat data:', err.message);
    }
  };

  useEffect(() => {
    muatSemuaData(false);
  }, []);
  const toggleType = (list, setList, tipe) => {
    setList(
      list.includes(tipe) ? list.filter((t) => t !== tipe) : [...list, tipe]
    );
  };

  const parseAngkaExcel = (val) => {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return val;
    const num = Number(
      String(val).trim().replace(/\./g, '').replace(/,/g, '.')
    );
    return isNaN(num) ? 0 : num;
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!selectedToko) {
      alert('Pilih nama toko berstatus Plan terlebih dahulu!');
      e.target.value = null;
      return;
    }

    const tokoObj = listTokoPlan.find(
      (t) => t.uniqueKey === selectedToko || t.label === selectedToko
    );
    const kodeToko = tokoObj ? tokoObj.kode : '-';
    const namaToko = tokoObj ? tokoObj.nama : selectedToko;
    const jenisSO = tokoObj ? tokoObj.jenis_so : 'Visit SO';

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const workbook = XLSX.read(evt.target.result, { type: 'binary' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      const payload = rawJson
        .filter((row) =>
          Object.values(row).some((v) => String(v).trim() !== '')
        )
        .map((rawRow) => {
          const item = {};
          Object.keys(rawRow).forEach((k) => {
            item[k.trim().toLowerCase()] = rawRow[k];
          });
          const getVal = (...keys) => {
            for (const key of keys) {
              if (
                item[key] !== undefined &&
                String(item[key]).trim() !== ''
              ) {
                return item[key];
              }
            }
            return '';
          };
          const actual = parseAngkaExcel(
            getVal('qty actual', 'actual', 'qty fisik', 'fisik')
          );
          const system = parseAngkaExcel(
            getVal('qty system', 'system', 'qty sistem', 'sistem', 'soh')
          );
          const value = parseAngkaExcel(getVal('value', 'harga', 'price'));
          const diff = actual - system;
          const barcodeRaw = getVal('barcode', 'kode barang', 'sku');
          const thnRaw = getVal('tahun produksi', 'thn', 'tahun');

          return {
            tgl_upload: tanggalSO,
            location: namaToko,
            kode_toko: kodeToko,
            jenis_so: jenisSO,
            barcode: barcodeRaw !== '' ? String(barcodeRaw).trim() : '-',
            product_name: String(
              getVal('product name', 'nama barang') || '-'
            ).trim(),
            thn: thnRaw !== '' ? String(thnRaw).trim() : '-',
            size: String(getVal('size', 'ukuran') || '-').trim(),
            value,
            type_kode: String(getVal('type', 'tipe') || '-').trim(),
            category: String(getVal('category', 'kategori') || '-').trim(),
            actual,
            system,
            diff,
            diff_value: diff * value,
          };
        });

      if (payload.length === 0) {
        alert('File Excel kosong atau format baris tidak terbaca.');
        return;
      }

      setLoading(true);
      let { error } = await supabase.from('hasil_so').insert(payload);
      if (error && error.message.includes('jenis_so')) {
        const fallbackPayload = payload.map(({ jenis_so, ...rest }) => rest);
        const retry = await supabase.from('hasil_so').insert(fallbackPayload);
        error = retry.error;
      }

      if (!error) {
        await supabase
          .from('jadwal_so')
          .update({ status: 'On-Progress' })
          .eq('nama_toko', namaToko)
          .eq('jenis_so', jenisSO);
        setFilterCabangUpload(namaToko);
        setSelectedToko('');
        setHalaman(1);
        e.target.value = null;
        clearCache(['hasil_so', 'hasil_so_norm', 'jadwal_so']);
        await muatSemuaData(true);
        alert(
          `Upload hasil SO (${jenisSO}) untuk "${namaToko}" (${payload.length} SKU) berhasil!`
        );
      } else {
        alert('Gagal menyimpan data: ' + error.message);
      }
      setLoading(false);
    };
    reader.readAsBinaryString(file);
  };

  const handleHapusDataCabang = async () => {
    const namaTarget =
      filterCabangUpload !== 'ALL'
        ? filterCabangUpload
        : dataTampil.length > 0
        ? dataTampil[0].location
        : '';
    if (!namaTarget) {
      alert(
        'Pilih cabang di Filter Cabang Sudah Upload yang ingin dihapus terlebih dahulu.'
      );
      return;
    }
    if (
      !window.confirm(
        `Hapus hasil upload "${namaTarget}" dan kembalikan cabang ini ke daftar upload (Plan)?`
      )
    ) {
      return;
    }

    setLoading(true);
    const { error } = await supabase
      .from('hasil_so')
      .delete()
      .eq('location', namaTarget);
    if (!error) {
      await supabase
        .from('jadwal_so')
        .update({ status: 'Planned' })
        .eq('nama_toko', namaTarget);
      setFilterCabangUpload('ALL');
      setHalaman(1);
      clearCache(['hasil_so', 'hasil_so_norm', 'jadwal_so']);
      await muatSemuaData(true);
      alert(
        `Data "${namaTarget}" berhasil dihapus. Nama cabang otomatis kembali ke daftar upload.`
      );
    } else {
      alert('Gagal menghapus data: ' + error.message);
    }
    setLoading(false);
  };

  const handleDownloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        Location: 'BOUTIQUE ALAM SUTERA',
        Barcode: '49660013726090',
        'Product Name': 'D. ARABELA 08 NERO',
        'Tahun Produksi': '2609',
        Size: '37',
        Value: 500000,
        Type: 'D',
        Category: 'Ladies',
        'Qty Actual': 2,
        'Qty System': 1,
        Diff: 1,
        'Diff Value': 500000,
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_SO');
    XLSX.writeFile(wb, 'Template_Upload_SO.xlsx');
  };

  const handleExportExcel = () => {
    if (dataFiltered.length === 0) return;
    const exportRows = dataFiltered.map((item) => ({
      'Tgl Upload': item.tgl_upload,
      Location: item.location,
      Barcode: item.barcode,
      'Product Name': item.product_name,
      'Tahun Produksi': item.thn,
      Size: item.size,
      Value: item.value,
      Type: item.type_kode,
      Category: item.category,
      'Qty Actual': item.actual,
      'Qty System': item.system,
      Diff: item.diff,
      'Diff Value': item.diff_value,
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Detail_Hasil_SO');
    XLSX.writeFile(wb, `Hasil_SO_${tanggalSO}.xlsx`);
  };

  const formatAngka = (num) => new Intl.NumberFormat('id-ID').format(num || 0);
  const listTokoPlanFiltered = listTokoPlan.filter((t) =>
    filterTypeInput.includes(t.jenis_so)
  );

  const dataByTypeDetail = dataTampil.filter((item) => {
    if (item.jenis_so) return filterTypeDetail.includes(item.jenis_so);
    const jenisSet =
      mapJenisSOToko[(item.location || '').trim().toUpperCase()];
    return jenisSet
      ? filterTypeDetail.some((t) => jenisSet.has(t))
      : filterTypeDetail.includes('Visit SO');
  });

  const cabangSudahUpload = Array.from(
    new Set(
      dataByTypeDetail.map((d) => d.location).filter((v) => v && v !== '-')
    )
  );
  const daftarKategori = [
    { label: 'Semua', value: 'ALL' },
    { label: 'Ladies', value: 'LADIES' },
    { label: 'Mens', value: 'MENS' },
    { label: 'Acc', value: 'ACC' },
    { label: 'S.Bag', value: 'S.BAG' },
  ];

  const dataFiltered = dataByTypeDetail.filter((item) => {
    const lolosCabang =
      filterCabangUpload === 'ALL' || item.location === filterCabangUpload;
    const catItem = (item.category || '').trim().toUpperCase();
    const lolosKategori =
      filterCategory === 'ALL' ||
      catItem === filterCategory ||
      (filterCategory === 'S.BAG' &&
        (catItem === 'S.BAG' || catItem === 'SBAG' || catItem === 'S BAG'));
    const lolosSelisih =
      filterSelisih === 'ALL' ||
      (filterSelisih === 'MINUS' && item.diff < 0) ||
      (filterSelisih === 'SURPLUS' && item.diff > 0) ||
      (filterSelisih === 'MATCH' && item.diff === 0);
    return lolosCabang && lolosKategori && lolosSelisih;
  });

  const totalHalaman = Math.max(1, Math.ceil(dataFiltered.length / perHalaman));
  const halamanAman = Math.min(halaman, totalHalaman);
  const dataHalamanIni = dataFiltered.slice(
    (halamanAman - 1) * perHalaman,
    halamanAman * perHalaman
  );

  const totalActual = dataFiltered.reduce(
    (sum, r) => sum + (r.actual || 0),
    0
  );
  const totalSystem = dataFiltered.reduce(
    (sum, r) => sum + (r.system || 0),
    0
  );
  const totalDiff = totalActual - totalSystem;
  const totalDiffValue = dataFiltered.reduce(
    (sum, r) => sum + (r.diff_value || 0),
    0
  );
  const totalValue = dataFiltered.reduce((sum, r) => sum + (r.value || 0), 0);
  const accuracyPct =
    totalSystem > 0 ? ((totalActual / totalSystem) * 100).toFixed(2) : '0.00';
  const discrepancyPct =
    totalValue > 0 ? ((totalDiffValue / totalValue) * 100).toFixed(2) : '0.00';
  const gridTableCols =
    '95px 190px 125px 1fr 55px 55px 90px 50px 95px 60px 60px 60px 95px 75px';
  return (
    <div style={{ padding: '24px', fontFamily: 'Inter, system-ui, sans-serif', color: '#0f172a' }}>
      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '18px 20px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 2px 0' }}>Input / Upload Hasil Stock Opname Baru</h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>1. Pilih Nama Toko dari Jadwal SO (Status Plan) → 2. Upload Excel → 3. Simpan ke Historical</p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={handleExportExcel} disabled={dataFiltered.length === 0} style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
              Export Excel ({dataFiltered.length} SKU)
            </button>
            <button onClick={handleDownloadTemplate} style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', color: '#15803d', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
              Download Template Excel
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px', background: '#f8fafc', padding: '7px 12px', borderRadius: '7px', border: '1px solid #e2e8f0', fontSize: '12.5px', marginBottom: '12px' }}>
          <span style={{ fontWeight: '700', color: '#475569' }}>Filter Type Pilihan Toko:</span>
          <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: '600', color: '#0f172a' }}>
            <input type="checkbox" checked={filterTypeInput.length === daftarTypeSO.length} onChange={(e) => { setFilterTypeInput(e.target.checked ? [...daftarTypeSO] : []); setSelectedToko(''); }} style={{ cursor: 'pointer' }} />
            <span>Semua Type</span>
          </label>
          {daftarTypeSO.map((tipe) => (
            <label key={tipe} style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: '#334155' }}>
              <input type="checkbox" checked={filterTypeInput.includes(tipe)} onChange={() => { toggleType(filterTypeInput, setFilterTypeInput, tipe); setSelectedToko(''); }} style={{ cursor: 'pointer' }} />
              <span>{tipe}</span>
            </label>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px auto', gap: '10px', alignItems: 'center' }}>
          <select value={selectedToko} onChange={(e) => setSelectedToko(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13.5px', backgroundColor: '#fff' }}>
            <option value="">-- Pilih Toko yang Akan Di-Upload Hasil SO ({listTokoPlanFiltered.length} Toko Plan) --</option>
            {listTokoPlanFiltered.map((toko) => (
              <option key={toko.uniqueKey} value={toko.uniqueKey}>{toko.label} [{toko.jenis_so}]</option>
            ))}
          </select>
          <input type="date" value={tanggalSO} onChange={(e) => setTanggalSO(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
          <label style={{ padding: '9px 16px', backgroundColor: selectedToko ? '#2563eb' : '#94a3b8', color: '#fff', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: selectedToko ? 'pointer' : 'not-allowed', whiteSpace: 'nowrap' }}>
            {loading ? 'Mengupload...' : 'Upload Excel Hasil SO'}
            <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} disabled={!selectedToko || loading} style={{ display: 'none' }} />
          </label>
        </div>
      </div>

      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 18px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>Filter Cabang Sudah Upload ({cabangSudahUpload.length} Toko):</span>
            <select value={filterCabangUpload} onChange={(e) => { setFilterCabangUpload(e.target.value); setHalaman(1); }} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600' }}>
              <option value="ALL">Semua Cabang ({cabangSudahUpload.length} Toko)</option>
              {cabangSudahUpload.map((cab, i) => (<option key={i} value={cab}>{cab}</option>))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f8fafc', padding: '5px 10px', borderRadius: '7px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
            <span style={{ fontWeight: '700', color: '#475569' }}>Type SO:</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontWeight: '600', color: '#0f172a' }}>
              <input type="checkbox" checked={filterTypeDetail.length === daftarTypeSO.length} onChange={(e) => { setFilterTypeDetail(e.target.checked ? [...daftarTypeSO] : []); setFilterCabangUpload('ALL'); setHalaman(1); }} style={{ cursor: 'pointer' }} />
              <span>Semua Type</span>
            </label>
            {daftarTypeSO.map((tipe) => (
              <label key={tipe} style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', color: '#334155' }}>
                <input type="checkbox" checked={filterTypeDetail.includes(tipe)} onChange={() => { toggleType(filterTypeDetail, setFilterTypeDetail, tipe); setFilterCabangUpload('ALL'); setHalaman(1); }} style={{ cursor: 'pointer' }} />
                <span>{tipe}</span>
              </label>
            ))}
          </div>
        </div>

        {(filterCabangUpload !== 'ALL' || dataTampil.length > 0) && (
          <button onClick={handleHapusDataCabang} style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
            Hapus Data Cabang Ini
          </button>
        )}
      </div>

      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ fontSize: '13.5px', fontWeight: '700' }}>Detail: {filterCabangUpload} ({dataFiltered.length} SKU)</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b' }}>Category:</span>
              {daftarKategori.map((kat) => {
                const aktif = filterCategory === kat.value;
                return (
                  <button key={kat.value} onClick={() => { setFilterCategory(kat.value); setHalaman(1); }} style={{ padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', border: aktif ? '1px solid #2563eb' : '1px solid #cbd5e1', backgroundColor: aktif ? '#2563eb' : '#f8fafc', color: aktif ? '#ffffff' : '#334155' }}>
                    {kat.label}
                  </button>
                );
              })}
            </div>
          </div>
          <select value={filterSelisih} onChange={(e) => { setFilterSelisih(e.target.value); setHalaman(1); }} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}>
            <option value="ALL">Filter Selisih: Semua</option>
            <option value="MINUS">Minus</option>
            <option value="SURPLUS">Surplus</option>
            <option value="MATCH">Match</option>
          </select>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '1150px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: gridTableCols, backgroundColor: '#eff6ff', padding: '9px 10px', fontSize: '11.5px', fontWeight: '700', color: '#1e3a8a', borderRadius: '6px 6px 0 0', alignItems: 'center' }}>
              <div style={{ gridColumn: '1 / 5', display: 'flex', gap: '14px', alignItems: 'center' }}>
                <span style={{ backgroundColor: '#dbeafe', padding: '3px 8px', borderRadius: '5px', color: '#1e40af' }}>Accuracy: {accuracyPct}%</span>
                <span style={{ backgroundColor: Number(discrepancyPct) > -0.3 ? '#dcfce7' : '#fee2e2', padding: '3px 8px', borderRadius: '5px', color: Number(discrepancyPct) > -0.3 ? '#166534' : '#991b1b' }}>Discrepancy: {discrepancyPct}%</span>
              </div>
              <div style={{ gridColumn: '5 / 7', textAlign: 'right', paddingRight: '10px' }}>SUBTOTAL ({dataFiltered.length} SKU):</div>
              <div style={{ textAlign: 'right' }}>{formatAngka(totalValue)}</div>
              <div></div>
              <div></div>
              <div style={{ textAlign: 'center' }}>{formatAngka(totalActual)}</div>
              <div style={{ textAlign: 'center' }}>{formatAngka(totalSystem)}</div>
              <div style={{ textAlign: 'center', color: totalDiff < 0 ? '#dc2626' : '#16a34a' }}>{formatAngka(totalDiff)}</div>
              <div style={{ textAlign: 'right', color: totalDiffValue < 0 ? '#dc2626' : '#16a34a' }}>{formatAngka(totalDiffValue)}</div>
              <div></div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: gridTableCols, backgroundColor: '#1e3a8a', color: '#fff', padding: '9px 10px', fontSize: '11.5px', fontWeight: '600' }}>
              <div>Tgl Upload</div><div>Location</div><div>Barcode</div><div>Product Name</div><div style={{ textAlign: 'center' }}>Thn</div><div style={{ textAlign: 'center' }}>Size</div><div style={{ textAlign: 'right' }}>Value</div><div style={{ textAlign: 'center' }}>Type</div><div>Category</div><div style={{ textAlign: 'center' }}>Actual</div><div style={{ textAlign: 'center' }}>System</div><div style={{ textAlign: 'center' }}>Diff</div><div style={{ textAlign: 'right' }}>Diff Value</div><div style={{ textAlign: 'center' }}>Remarks</div>
            </div>

            {dataHalamanIni.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>Tidak ada data SKU untuk filter kategori/cabang yang dipilih.</div>
            ) : (
              dataHalamanIni.map((item, idx) => {
                const statusBadge = item.diff < 0 ? 'Minus' : item.diff > 0 ? 'Surplus' : 'Match';
                const badgeStyle = item.diff < 0 ? { backgroundColor: '#fee2e2', color: '#991b1b' } : item.diff > 0 ? { backgroundColor: '#dcfce7', color: '#166534' } : { backgroundColor: '#f1f5f9', color: '#475569' };
                return (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: gridTableCols, padding: '8px 10px', fontSize: '12px', borderBottom: '1px solid #f1f5f9', alignItems: 'center' }}>
                    <div>{item.tgl_upload}</div>
                    <div style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: '1.3', paddingRight: '8px', fontWeight: '600' }}>{item.location}</div>
                    <div>{item.barcode}</div>
                    <div style={{ whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: '1.3', paddingRight: '8px' }}>{item.product_name}</div>
                    <div style={{ textAlign: 'center' }}>{item.thn}</div>
                    <div style={{ textAlign: 'center' }}>{item.size}</div>
                    <div style={{ textAlign: 'right' }}>{formatAngka(item.value)}</div>
                    <div style={{ textAlign: 'center' }}>{item.type_kode}</div>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.category}</div>
                    <div style={{ textAlign: 'center' }}>{formatAngka(item.actual)}</div>
                    <div style={{ textAlign: 'center' }}>{formatAngka(item.system)}</div>
                    <div style={{ textAlign: 'center', fontWeight: '700', color: item.diff < 0 ? '#dc2626' : item.diff > 0 ? '#16a34a' : '#334155' }}>{formatAngka(item.diff)}</div>
                    <div style={{ textAlign: 'right', fontWeight: '700', color: item.diff_value < 0 ? '#dc2626' : item.diff_value > 0 ? '#16a34a' : '#334155' }}>{formatAngka(item.diff_value)}</div>
                    <div style={{ textAlign: 'center' }}>
                      <span style={{ padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: '600', ...badgeStyle }}>{statusBadge}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {totalHalaman > 1 && (
          <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
            <span>Halaman <b>{halamanAman}</b> dari <b>{totalHalaman}</b> (Total {dataFiltered.length} SKU)</span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setHalaman((p) => Math.max(1, p - 1))} disabled={halamanAman === 1} style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === 1 ? '#f8fafc' : '#fff', cursor: halamanAman === 1 ? 'not-allowed' : 'pointer', fontWeight: '600' }}>← Sebelumnya</button>
              <button onClick={() => setHalaman((p) => Math.min(totalHalaman, p + 1))} disabled={halamanAman === totalHalaman} style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === totalHalaman ? '#f8fafc' : '#fff', cursor: halamanAman === totalHalaman ? 'not-allowed' : 'pointer', fontWeight: '600' }}>Berikutnya →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
