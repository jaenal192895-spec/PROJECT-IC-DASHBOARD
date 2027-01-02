import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { getCache, setCache, clearCache } from './dataCache';
import { Plus, Trash2, Search } from 'lucide-react';

export default function MenuJadwal() {
  const [jadwal, setJadwal] = useState(() => getCache('jadwal_so') || []);
  const [masterCabang, setMasterCabang] = useState(() => getCache('master_cabang') || []);
  const [cariCabang, setCariCabang] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [pilihSemuaCabang, setPilihSemuaCabang] = useState(false);
  const [halaman, setHalaman] = useState(1);
  const perHalaman = 100;

  const daftarTypeSO = ['Visit SO', 'Self SO'];
  const [filterTypes, setFilterTypes] = useState(['Visit SO', 'Self SO']);

  const [form, setForm] = useState({
    kode_toko: '',
    nama_toko: '',
    jenis_so: 'Visit SO',
    tanggal_plan: '',
    tanggal_selesai: '',
    status: 'Planned',
    approval_status: 'Pending',
  });

  const loadData = async (forceRefresh = false) => {
    if (!forceRefresh && getCache('jadwal_so') && getCache('master_cabang')) {
      setJadwal(getCache('jadwal_so'));
      setMasterCabang(getCache('master_cabang'));
      return;
    }
    const [{ data: dataJadwal }, { data: dataCabang }] = await Promise.all([
      supabase.from('jadwal_so').select('*').order('tanggal_plan', { ascending: true }),
      supabase.from('master_cabang').select('*').order('nama_cabang', { ascending: true }),
    ]);
    if (dataJadwal) { setCache('jadwal_so', dataJadwal); setJadwal(dataJadwal); }
    if (dataCabang) { setCache('master_cabang', dataCabang); setMasterCabang(dataCabang); }
  };

  useEffect(() => { loadData(false); }, []);

  const pilihCabang = (cabang) => {
    setForm({ ...form, kode_toko: cabang.kode_toko || '-', nama_toko: cabang.nama_cabang });
    setCariCabang(`${cabang.kode_toko ? cabang.kode_toko + ' - ' : ''}${cabang.nama_cabang}`);
    setShowDropdown(false);
  };

  const resetPilihanCabang = () => {
    setCariCabang('');
    setForm({ ...form, kode_toko: '', nama_toko: '' });
    setShowDropdown(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (pilihSemuaCabang) {
      if (masterCabang.length === 0) { alert('Data cabang di Master Source masih kosong!'); return; }
      const payloads = masterCabang.map((cab) => ({
        kode_toko: cab.kode_toko || '-',
        nama_toko: cab.nama_cabang,
        jenis_so: form.jenis_so,
        tanggal_plan: form.tanggal_plan,
        tanggal_selesai: form.tanggal_selesai || form.tanggal_plan,
        periode: form.tanggal_plan ? form.tanggal_plan.slice(0, 7) : '2027-01',
        minggu_ke: 'SO Schedule',
        status: form.status,
        approval_status: form.approval_status,
      }));
      const { error } = await supabase.from('jadwal_so').insert(payloads);
      if (!error) {
        alert(`Berhasil menambahkan jadwal SO untuk ${payloads.length} cabang sekaligus!`);
        setForm({ ...form, kode_toko: '', nama_toko: '', tanggal_plan: '', tanggal_selesai: '' });
        setCariCabang('');
        setPilihSemuaCabang(false);
        clearCache(['jadwal_so']);
        loadData(true);
      } else alert('Gagal menyimpan jadwal massal: ' + error.message);
      return;
    }

    if (!form.nama_toko) { alert('Silakan pilih cabang terlebih dahulu dari daftar pencarian!'); return; }
    const payload = {
      ...form,
      periode: form.tanggal_plan ? form.tanggal_plan.slice(0, 7) : '2027-01',
      minggu_ke: 'SO Schedule',
      tanggal_selesai: form.tanggal_selesai || form.tanggal_plan,
    };
    const { error } = await supabase.from('jadwal_so').insert([payload]);
    if (!error) {
      alert('Jadwal SO berhasil ditambahkan!');
      setForm({ ...form, kode_toko: '', nama_toko: '', tanggal_plan: '', tanggal_selesai: '' });
      setCariCabang('');
      clearCache(['jadwal_so']);
      loadData(true);
    } else alert('Gagal menyimpan: ' + error.message);
  };

    const ubahTanggal = async (id, field, nilaiBaru, itemSaatIni) => {
    if (!nilaiBaru) return;
    const updateData = { [field]: nilaiBaru };
    if (field === 'tanggal_plan') {
      updateData.periode = nilaiBaru.slice(0, 7);
      if (itemSaatIni.tanggal_selesai && itemSaatIni.tanggal_selesai < nilaiBaru) {
        updateData.tanggal_selesai = nilaiBaru;
      }
    }
    const updatedList = jadwal.map((item) =>
      item.id === id ? { ...item, ...updateData } : item
    );
    setJadwal(updatedList);
    setCache('jadwal_so', updatedList);

    const { error } = await supabase.from('jadwal_so').update(updateData).eq('id', id);
    if (error) {
      alert('Gagal memperbarui tanggal: ' + error.message);
      loadData(true);
    }
  };

  const ubahStatus = async (id, statusBaru) => {
    const updateData = { status: statusBaru };
    if (statusBaru === 'Done') {
      updateData.tanggal_aktual = new Date().toISOString().split('T')[0];
    }
    const updatedList = jadwal.map((item) =>
      item.id === id ? { ...item, ...updateData } : item
    );
    setJadwal(updatedList);
    setCache('jadwal_so', updatedList);

    const { error } = await supabase.from('jadwal_so').update(updateData).eq('id', id);
    if (error) {
      alert('Gagal memperbarui status: ' + error.message);
      loadData(true);
    }
  };

  const ubahApproval = async (id, approvalBaru) => {
    const updatedList = jadwal.map((item) =>
      item.id === id ? { ...item, approval_status: approvalBaru } : item
    );
    setJadwal(updatedList);
    setCache('jadwal_so', updatedList);

    const { error } = await supabase
      .from('jadwal_so')
      .update({ approval_status: approvalBaru })
      .eq('id', id);
    if (error) {
      alert('Gagal memperbarui approval: ' + error.message);
      loadData(true);
    }
  };

  const hapusJadwal = async (id, namaToko) => {
    if (!window.confirm(`Hapus jadwal SO untuk "${namaToko}"?`)) return;
    const { error } = await supabase.from('jadwal_so').delete().eq('id', id);
    if (!error) { clearCache(['jadwal_so']); loadData(true); }
    else alert('Gagal menghapus: ' + error.message);
  };

  const hitungDurasi = (mulai, selesai) => {
    if (!mulai) return '-';
    const d1 = new Date(mulai);
    const d2 = new Date(selesai || mulai);
    const diffHari = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
    return `${diffHari > 0 ? diffHari : 1} Hari`;
  };

  const toggleFilterType = (type) => {
    setHalaman(1);
    setFilterTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };

  const toggleSemuaType = (checked) => {
    setHalaman(1);
    setFilterTypes(checked ? [...daftarTypeSO] : []);
  };

  const filteredCabang = masterCabang.filter(
    (c) => (c.nama_cabang || '').toLowerCase().includes(cariCabang.toLowerCase()) || (c.kode_toko || '').toLowerCase().includes(cariCabang.toLowerCase())
  );

  const jadwalFiltered = jadwal.filter((item) => filterTypes.includes(item.jenis_so));
  const totalHalaman = Math.max(1, Math.ceil(jadwalFiltered.length / perHalaman));
  const halamanAman = Math.min(halaman, totalHalaman);
  const jadwalHalamanIni = jadwalFiltered.slice((halamanAman - 1) * perHalaman, halamanAman * perHalaman);

  const totalToko = jadwal.length;
  const totalDone = jadwal.filter((j) => j.status === 'Done').length;
  const persenKunjungan = totalToko > 0 ? Math.round((totalDone / totalToko) * 100) : 0;
  const gridCols = '1.7fr 118px 118px 65px 82px 120px 95px 42px';
  return (
    <div style={{ padding: '24px' }}>
      <h2 style={{ fontSize: '22px', fontWeight: 'bold', marginBottom: '16px' }}>Jadwal & Progress Stock Opname</h2>

      <div style={{ background: '#fff', padding: '16px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontWeight: '600', fontSize: '14px' }}>
          <span>Progress Kunjungan / Penyelesaian SO ({totalDone} dari {totalToko} Toko)</span>
          <span style={{ color: '#2563eb' }}>{persenKunjungan}%</span>
        </div>
        <div style={{ width: '100%', background: '#e2e8f0', height: '10px', borderRadius: '6px', overflow: 'hidden' }}>
          <div style={{ width: `${persenKunjungan}%`, background: '#2563eb', height: '100%', transition: 'width 0.3s' }} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '20px', alignItems: 'start' }}>
        <form onSubmit={handleSubmit} style={{ background: '#fff', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ fontWeight: 'bold', fontSize: '16px', margin: 0 }}>Form Jadwal Baru SO</h3>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', background: pilihSemuaCabang ? '#eff6ff' : '#f8fafc', padding: '9px 10px', borderRadius: '6px', border: pilihSemuaCabang ? '1px solid #93c5fd' : '1px solid #e2e8f0', cursor: 'pointer', fontSize: '12.5px', fontWeight: '600', color: pilihSemuaCabang ? '#1e40af' : '#334155' }}>
            <input type="checkbox" checked={pilihSemuaCabang} onChange={(e) => { setPilihSemuaCabang(e.target.checked); if (e.target.checked) setShowDropdown(false); }} style={{ width: '15px', height: '15px', cursor: 'pointer' }} />
            <span>Pilih semua cabang/toko sekaligus ({masterCabang.length} Toko)</span>
          </label>

          {!pilihSemuaCabang && (
            <div style={{ position: 'relative' }}>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>Cari Kode / Nama Cabang *</label>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0 8px', background: '#fff' }}>
                <Search size={15} color="#64748b" />
                <input placeholder="Ketik kode atau nama toko..." value={cariCabang} onFocus={() => setShowDropdown(true)} onChange={(e) => { setCariCabang(e.target.value); setShowDropdown(true); }} style={{ width: '100%', padding: '8px', border: 'none', outline: 'none', fontSize: '13px' }} />
                {(cariCabang || form.nama_toko) && (
                  <button type="button" onClick={resetPilihanCabang} title="Hapus teks / pilihan cabang" style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569', fontWeight: '700', fontSize: '11px', flexShrink: 0 }}>✕</button>
                )}
              </div>

              {showDropdown && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, maxHeight: '220px', overflowY: 'auto', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', boxShadow: '0 8px 20px rgba(0,0,0,0.12)', zIndex: 20, marginTop: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0 }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>Pilih Cabang ({filteredCabang.length})</span>
                    <button type="button" onClick={() => setShowDropdown(false)} title="Tutup daftar cabang" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '4px', padding: '2px 7px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>✕ Tutup</button>
                  </div>
                  {filteredCabang.length === 0 ? (
                    <div style={{ padding: '10px', fontSize: '12px', color: '#64748b' }}>Cabang tidak ditemukan di Master Source.</div>
                  ) : (
                    filteredCabang.map((c, i) => (
                      <div key={i} onClick={() => pilihCabang(c)} style={{ padding: '8px 12px', fontSize: '12.5px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', background: form.nama_toko === c.nama_cabang ? '#eff6ff' : '#fff' }}>
                        <div style={{ fontWeight: '700', color: '#0f172a' }}>{c.nama_cabang}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>{c.kode_toko || '-'} • {c.tipe_cabang}</div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {!pilihSemuaCabang && form.nama_toko && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', background: '#eff6ff', padding: '8px 10px', borderRadius: '6px', fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
              <span>Terpilih: <b>{form.nama_toko}</b> ({form.kode_toko})</span>
              <button type="button" onClick={resetPilihanCabang} title="Batalkan toko terpilih" style={{ background: '#dbeafe', color: '#1e40af', border: 'none', borderRadius: '4px', padding: '2px 6px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', flexShrink: 0 }}>✕</button>
            </div>
          )}

          {pilihSemuaCabang && (
            <div style={{ background: '#eff6ff', padding: '8px 10px', borderRadius: '6px', fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
              Mode Massal Aktif: Jadwal akan dibuat untuk seluruh <b>{masterCabang.length} cabang</b> dari Master Source.
            </div>
          )}

          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}>Type SO</label>
            <select value={form.jenis_so} onChange={(e) => setForm({ ...form, jenis_so: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}>
              <option value="Visit SO">Visit SO</option>
              <option value="Self SO">Self SO</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}>Tanggal Mulai *</label>
              <input type="date" value={form.tanggal_plan} onChange={(e) => setForm({ ...form, tanggal_plan: e.target.value })} required style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '12.5px' }} />
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}>Tanggal Selesai</label>
              <input type="date" value={form.tanggal_selesai} min={form.tanggal_plan} onChange={(e) => setForm({ ...form, tanggal_selesai: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '12.5px' }} />
            </div>
          </div>

          <button type="submit" style={{ background: '#2563eb', color: '#fff', padding: '10px', borderRadius: '6px', border: 'none', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px' }}>
            <Plus size={18} /> {pilihSemuaCabang ? `Simpan Semua (${masterCabang.length} Toko)` : 'Simpan Jadwal SO'}
          </button>
        </form>

        <div style={{ background: '#fff', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
            <h3 style={{ fontWeight: 'bold', fontSize: '16px', margin: 0 }}>Daftar Jadwal SO ({jadwalFiltered.length} dari {jadwal.length} Toko)</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#f8fafc', padding: '6px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12.5px' }}>
              <span style={{ fontWeight: '700', color: '#475569' }}>Filter Type:</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: '600', color: '#0f172a' }}>
                <input type="checkbox" checked={filterTypes.length === daftarTypeSO.length} onChange={(e) => toggleSemuaType(e.target.checked)} style={{ cursor: 'pointer' }} />
                <span>Semua Type</span>
              </label>
              {daftarTypeSO.map((tipe) => (
                <label key={tipe} style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: '#334155' }}>
                  <input type="checkbox" checked={filterTypes.includes(tipe)} onChange={() => toggleFilterType(tipe)} style={{ cursor: 'pointer' }} />
                  <span>{tipe}</span>
                </label>
              ))}
            </div>
          </div>

          <div style={{ minWidth: '830px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: gridCols, background: '#f1f5f9', padding: '10px', fontSize: '12px', fontWeight: 'bold', color: '#334155', borderRadius: '6px', gap: '6px' }}>
              <div>Store</div><div>Start Date</div><div>Due Date</div><div>Duration</div><div>Type</div><div>Status</div><div>Approval</div><div>Hapus</div>
            </div>

            {jadwalHalamanIni.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                {jadwal.length === 0 ? 'Belum ada jadwal SO. Pilih cabang di form sebelah kiri untuk membuat jadwal.' : 'Tidak ada jadwal yang sesuai dengan pilihan filter Type SO di atas.'}
              </div>
            ) : (
              jadwalHalamanIni.map((item) => (
                <div key={item.id} style={{ display: 'grid', gridTemplateColumns: gridCols, padding: '10px', fontSize: '13px', borderBottom: '1px solid #e2e8f0', alignItems: 'center', gap: '6px' }}>
                  <div>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{item.nama_toko}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{item.kode_toko}</div>
                  </div>
                  <div>
                    <input type="date" value={item.tanggal_plan || ''} onChange={(e) => ubahTanggal(item.id, 'tanggal_plan', e.target.value, item)} style={{ width: '100%', padding: '4px 5px', fontSize: '11.5px', border: '1px solid #cbd5e1', borderRadius: '5px', color: '#0f172a', background: '#fff' }} />
                  </div>
                  <div>
                    <input type="date" value={item.tanggal_selesai || item.tanggal_plan || ''} min={item.tanggal_plan || ''} onChange={(e) => ubahTanggal(item.id, 'tanggal_selesai', e.target.value, item)} style={{ width: '100%', padding: '4px 5px', fontSize: '11.5px', border: '1px solid #cbd5e1', borderRadius: '5px', color: '#0f172a', background: '#fff' }} />
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>{hitungDurasi(item.tanggal_plan, item.tanggal_selesai)}</div>
                  <div>
                    <span style={{ background: item.jenis_so === 'Self SO' ? '#dcfce7' : '#eef2ff', color: item.jenis_so === 'Self SO' ? '#15803d' : '#4f46e5', padding: '3px 7px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>
                      {item.jenis_so}
                    </span>
                  </div>
                  <div>
                       <select value={item.status} onChange={(e) => ubahStatus(item.id, e.target.value)} style={{ width: '100%', padding: '5px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600', background: item.status === 'Done' ? '#dcfce7' : item.status === 'On-Progress' ? '#fef9c3' : '#f8fafc' }}>
                      <option value="Planned">Plan</option>
                      <option value="On-Progress">On Progress</option>
                      <option value="Pending Review">Pending Review</option>
                      <option value="Done">Done</option>
                    </select>
                  </div>
                  <div>
                    <select value={item.approval_status || 'Pending'} onChange={(e) => ubahApproval(item.id, e.target.value)} style={{ width: '100%', padding: '5px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700', background: item.approval_status === 'CEO' ? '#dbeafe' : item.approval_status && item.approval_status !== 'Pending' ? '#fef3c7' : '#f8fafc', color: '#0f172a' }}>
                      <option value="Pending">Pending</option>
                      <option value="IC">IC</option>
                      <option value="SK">SK</option>
                      <option value="SM">SM</option>
                      <option value="SOM">SOM</option>
                      <option value="CEO">CEO</option>
                    </select>
                  </div>
                  <div>
                    <button onClick={() => hapusJadwal(item.id, item.nama_toko)} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }} title="Hapus Jadwal">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {totalHalaman > 1 && (
            <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', color: '#475569' }}>
              <span>Halaman <b>{halamanAman}</b> dari <b>{totalHalaman}</b> (Total {jadwalFiltered.length} Jadwal)</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => setHalaman((p) => Math.max(1, p - 1))} disabled={halamanAman === 1} style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === 1 ? '#f8fafc' : '#fff', cursor: halamanAman === 1 ? 'not-allowed' : 'pointer', fontWeight: '600' }}>← Sebelumnya</button>
                <button type="button" onClick={() => setHalaman((p) => Math.min(totalHalaman, p + 1))} disabled={halamanAman === totalHalaman} style={{ padding: '5px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: halamanAman === totalHalaman ? '#f8fafc' : '#fff', cursor: halamanAman === totalHalaman ? 'not-allowed' : 'pointer', fontWeight: '600' }}>Berikutnya →</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
