import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from './supabase';

export default function MenuHasil() {
  const [listTokoPlan, setListTokoPlan] = useState([]);
  const [selectedToko, setSelectedToko] = useState('');
  const [tanggalSO, setTanggalSO] = useState(new Date().toISOString().split('T')[0]);
  const [dataTampil, setDataTampil] = useState([]);
  const [filterCabangUpload, setFilterCabangUpload] = useState('ALL');
  const [filterSelisih, setFilterSelisih] = useState('ALL');
  const [loading, setLoading] = useState(false);

  // Ambil daftar toko dari tabel jadwal_so yang statusnya "Plan" (value: 'Planned')
  const fetchTokoStatusPlan = async () => {
    try {
      const { data, error } = await supabase
        .from('jadwal_so')
        .select('id, kode_toko, nama_toko, status')
        .in('status', ['Planned', 'Plan'])
        .order('nama_toko', { ascending: true });

      if (error) throw error;

      const mapUnik = new Map();
      (data || []).forEach((row) => {
        const kode = row.kode_toko && row.kode_toko !== '-' ? row.kode_toko.trim() : '';
        const nama = (row.nama_toko || '').trim();

        if (nama) {
          const label = kode ? `${kode} - ${nama}` : nama;
          if (!mapUnik.has(label)) {
            mapUnik.set(label, {
              id: row.id,
              kode: kode || '-',
              nama,
              label,
            });
          }
        }
      });

      setListTokoPlan(Array.from(mapUnik.values()));
    } catch (err) {
      console.error('Gagal mengambil jadwal status Plan:', err.message);
    }
  };

  useEffect(() => {
    fetchTokoStatusPlan();
  }, []);

  // Upload Excel & ubah status jadwal dari Plan -> On-Progress / Done (opsional otomatis)
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!selectedToko) {
      alert('Pilih nama toko berstatus Plan terlebih dahulu!');
      e.target.value = null;
      return;
    }

    const tokoObj = listTokoPlan.find((t) => t.label === selectedToko);
    const kodeToko = tokoObj ? tokoObj.kode : '-';
    const namaToko = tokoObj ? tokoObj.nama : selectedToko;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const bstr = evt.target.result;
      const workbook = XLSX.read(bstr, { type: 'binary' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json(worksheet);

      const formatted = rawJson.map((item) => {
        const actual = Number(item['Actual'] ?? item['Qty Fisik'] ?? item['Fisik'] ?? 0);
        const system = Number(item['System'] ?? item['Qty Sistem'] ?? item['Sistem'] ?? 0);
        const value = Number(item['Value'] ?? item['Harga'] ?? item['Price'] ?? 0);
        const diff = actual - system;

        return {
          tgl_upload: tanggalSO,
          location: namaToko,
          kode_toko: kodeToko,
          barcode: String(item['Barcode'] || item['Kode Barang'] || item['SKU'] || '-'),
          product_name: String(item['Product Name'] || item['Nama Barang'] || '-'),
          thn: String(item['Thn'] || item['Tahun'] || '-'),
          size: String(item['Size'] || '-'),
          value: value,
          type_kode: String(item['Type'] || '-'),
          category: String(item['Category'] || item['Kategori'] || '-'),
          actual: actual,
          system: system,
          diff: diff,
          diff_value: diff * value,
        };
      });

      setLoading(true);
      // Simpan ke tabel hasil_so (sesuaikan jika nama tabel hasil SO Anda berbeda)
      const { error } = await supabase.from('hasil_so').insert(formatted);

      if (!error) {
        // Otomatis ubah status di jadwal_so dari 'Planned' menjadi 'On-Progress' agar hilang dari dropdown Plan
        await supabase
          .from('jadwal_so')
          .update({ status: 'On-Progress' })
          .eq('nama_toko', namaToko)
          .in('status', ['Planned', 'Plan']);

        setDataTampil(formatted);
        setSelectedToko('');
        e.target.value = null;
        await fetchTokoStatusPlan();
        alert(`Upload hasil SO untuk ${namaToko} berhasil! Status jadwal otomatis diperbarui.`);
      } else {
        alert('Gagal menyimpan data: ' + error.message);
      }
      setLoading(false);
    };

    reader.readAsBinaryString(file);
  };

  // Hapus data cabang & kembalikan status jadwal ke 'Planned' agar muncul lagi di list
  const handleHapusDataCabang = async () => {
    const namaTarget =
      filterCabangUpload !== 'ALL'
        ? filterCabangUpload
        : dataTampil.length > 0
        ? dataTampil[0].location
        : '';

    if (!namaTarget) {
      alert('Pilih cabang yang ingin dihapus datanya terlebih dahulu.');
      return;
    }

    if (!window.confirm(`Hapus hasil upload "${namaTarget}" dan kembalikan status jadwal ke Plan?`)) {
      return;
    }

    setLoading(true);
    const { error } = await supabase.from('hasil_so').delete().eq('location', namaTarget);

    if (!error) {
      await supabase
        .from('jadwal_so')
        .update({ status: 'Planned' })
        .eq('nama_toko', namaTarget);

      setDataTampil((prev) => prev.filter((item) => item.location !== namaTarget));
      setFilterCabangUpload('ALL');
      await fetchTokoStatusPlan();
      alert(`Data ${namaTarget} dihapus dan cabang kembali muncul di daftar Plan.`);
    } else {
      alert('Gagal menghapus data: ' + error.message);
    }
    setLoading(false);
  };

  const handleDownloadTemplate = () => {
    const template = [
      {
        Barcode: '899123456789',
        'Product Name': 'Contoh Artikel',
        Thn: '2026',
        Size: 'L',
        Value: 150000,
        Type: 'REG',
        Category: 'Apparel',
        Actual: 10,
        System: 10,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(template);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_SO');
    XLSX.writeFile(wb, 'Template_Hasil_SO.xlsx');
  };

  const handleExportExcel = () => {
    if (dataFiltered.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(dataFiltered);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Detail_Hasil_SO');
    XLSX.writeFile(wb, `Hasil_SO_${tanggalSO}.xlsx`);
  };

  const formatAngka = (num) => new Intl.NumberFormat('id-ID').format(num || 0);

  const cabangSudahUpload = Array.from(new Set(dataTampil.map((d) => d.location)));

  const dataFiltered = dataTampil.filter((item) => {
    const lolosCabang = filterCabangUpload === 'ALL' || item.location === filterCabangUpload;
    const lolosSelisih =
      filterSelisih === 'ALL' ||
      (filterSelisih === 'MINUS' && item.diff < 0) ||
      (filterSelisih === 'SURPLUS' && item.diff > 0) ||
      (filterSelisih === 'MATCH' && item.diff === 0);
    return lolosCabang && lolosSelisih;
  });

  const totalActual = dataFiltered.reduce((sum, r) => sum + (r.actual || 0), 0);
  const totalSystem = dataFiltered.reduce((sum, r) => sum + (r.system || 0), 0);
  const totalDiff = totalActual - totalSystem;
  const totalDiffValue = dataFiltered.reduce((sum, r) => sum + (r.diff_value || 0), 0);
  const totalValue = dataFiltered.reduce((sum, r) => sum + (r.value || 0), 0);
  return (
    <div style={{ padding: '24px', fontFamily: 'Inter, system-ui, sans-serif', color: '#0f172a' }}>
      {/* Header Atas */}
      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '18px 20px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 2px 0' }}>
              Input / Upload Hasil Stock Opname Baru
            </h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
              1. Pilih Nama Toko dari Jadwal SO (Status Plan) → 2. Upload Excel → 3. Simpan ke Historical
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleExportExcel}
              disabled={dataFiltered.length === 0}
              style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #bfdbfe', backgroundColor: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
            >
              Export Excel
            </button>
            <button
              onClick={handleDownloadTemplate}
              style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', color: '#15803d', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
            >
              Download Template Excel
            </button>
          </div>
        </div>

        {/* Baris Dropdown Toko Plan, Tanggal, dan Upload */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px auto', gap: '10px', alignItems: 'center' }}>
          <select
            value={selectedToko}
            onChange={(e) => setSelectedToko(e.target.value)}
            style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13.5px', backgroundColor: '#fff' }}
          >
            <option value="">
              -- Pilih Toko yang Akan Di-Upload Hasil SO ({listTokoPlan.length} Toko Plan) --
            </option>
            {listTokoPlan.map((toko) => (
              <option key={toko.id} value={toko.label}>
                {toko.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={tanggalSO}
            onChange={(e) => setTanggalSO(e.target.value)}
            style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
          />

          <label
            style={{
              padding: '9px 16px',
              backgroundColor: selectedToko ? '#2563eb' : '#94a3b8',
              color: '#fff',
              borderRadius: '6px',
              fontSize: '13px',
              fontWeight: '600',
              cursor: selectedToko ? 'pointer' : 'not-allowed',
              whiteSpace: 'nowrap',
            }}
          >
            {loading ? 'Mengupload...' : 'Upload Excel Hasil SO'}
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileUpload}
              disabled={!selectedToko || loading}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>

      {/* Filter Cabang Sudah Upload */}
      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 18px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>
            Filter Cabang Sudah Upload ({cabangSudahUpload.length} Toko):
          </span>
          <select
            value={filterCabangUpload}
            onChange={(e) => setFilterCabangUpload(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
          >
            <option value="ALL">Semua Cabang ({cabangSudahUpload.length} Toko)</option>
            {cabangSudahUpload.map((cab, i) => (
              <option key={i} value={cab}>
                {cab}
              </option>
            ))}
          </select>
        </div>

        {(filterCabangUpload !== 'ALL' || dataTampil.length > 0) && (
          <button
            onClick={handleHapusDataCabang}
            style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
          >
            Hapus Data Cabang Ini
          </button>
        )}
      </div>

      {/* Tabel Detail Hasil SO */}
      <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ fontSize: '13.5px', fontWeight: '700' }}>
            Detail: {filterCabangUpload} ({dataFiltered.length} SKU)
          </div>

          <select
            value={filterSelisih}
            onChange={(e) => setFilterSelisih(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
          >
            <option value="ALL">Filter Selisih: Semua</option>
            <option value="MINUS">Minus</option>
            <option value="SURPLUS">Surplus</option>
            <option value="MATCH">Match</option>
          </select>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '1050px' }}>
            {/* Baris Subtotal */}
            <div style={{ display: 'grid', gridTemplateColumns: '95px 150px 110px 1fr 55px 55px 85px 70px 100px 65px 65px 65px 95px 80px', backgroundColor: '#eff6ff', padding: '8px 10px', fontSize: '11.5px', fontWeight: '700', color: '#1e3a8a', borderRadius: '6px 6px 0 0' }}>
              <div style={{ gridColumn: '1 / 7', textAlign: 'right', paddingRight: '12px' }}>
                SUBTOTAL ({dataFiltered.length} SKU):
              </div>
              <div style={{ textAlign: 'right' }}>{formatAngka(totalValue)}</div>
              <div></div>
              <div></div>
              <div style={{ textAlign: 'center' }}>{formatAngka(totalActual)}</div>
              <div style={{ textAlign: 'center' }}>{formatAngka(totalSystem)}</div>
              <div style={{ textAlign: 'center', color: totalDiff < 0 ? '#dc2626' : '#16a34a' }}>{formatAngka(totalDiff)}</div>
              <div style={{ textAlign: 'right', color: totalDiffValue < 0 ? '#dc2626' : '#16a34a' }}>{formatAngka(totalDiffValue)}</div>
              <div></div>
            </div>

            {/* Header Kolom */}
            <div style={{ display: 'grid', gridTemplateColumns: '95px 150px 110px 1fr 55px 55px 85px 70px 100px 65px 65px 65px 95px 80px', backgroundColor: '#1e3a8a', color: '#fff', padding: '9px 10px', fontSize: '11.5px', fontWeight: '600' }}>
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

            {/* Isi Data */}
            {dataFiltered.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                Belum ada data hasil upload. Pilih toko berstatus Plan di atas lalu upload file Excel SO.
              </div>
            ) : (
              dataFiltered.map((item, idx) => {
                const statusBadge = item.diff < 0 ? 'Minus' : item.diff > 0 ? 'Surplus' : 'Match';
                const badgeStyle =
                  item.diff < 0
                    ? { backgroundColor: '#fee2e2', color: '#991b1b' }
                    : item.diff > 0
                    ? { backgroundColor: '#dcfce7', color: '#166534' }
                    : { backgroundColor: '#f1f5f9', color: '#475569' };

                return (
                  <div
                    key={idx}
                    style={{ display: 'grid', gridTemplateColumns: '95px 150px 110px 1fr 55px 55px 85px 70px 100px 65px 65px 65px 95px 80px', padding: '8px 10px', fontSize: '12px', borderBottom: '1px solid #f1f5f9', alignItems: 'center' }}
                  >
                    <div>{item.tgl_upload}</div>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: '6px' }}>{item.location}</div>
                    <div>{item.barcode}</div>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: '6px' }}>{item.product_name}</div>
                    <div style={{ textAlign: 'center' }}>{item.thn}</div>
                    <div style={{ textAlign: 'center' }}>{item.size}</div>
                    <div style={{ textAlign: 'right' }}>{formatAngka(item.value)}</div>
                    <div style={{ textAlign: 'center' }}>{item.type_kode}</div>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.category}
                    </div>
                    <div style={{ textAlign: 'center' }}>{formatAngka(item.actual)}</div>
                    <div style={{ textAlign: 'center' }}>{formatAngka(item.system)}</div>
                    <div
                      style={{
                        textAlign: 'center',
                        fontWeight: '700',
                        color: item.diff < 0 ? '#dc2626' : item.diff > 0 ? '#16a34a' : '#334155',
                      }}
                    >
                      {formatAngka(item.diff)}
                    </div>
                    <div
                      style={{
                        textAlign: 'right',
                        fontWeight: '700',
                        color: item.diff_value < 0 ? '#dc2626' : item.diff_value > 0 ? '#16a34a' : '#334155',
                      }}
                    >
                      {formatAngka(item.diff_value)}
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '10px',
                          fontSize: '11px',
                          fontWeight: '600',
                          ...badgeStyle,
                        }}
                      >
                        {statusBadge}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
