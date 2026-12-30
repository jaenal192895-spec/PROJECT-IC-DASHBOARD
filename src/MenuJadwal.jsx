import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { Plus, Trash2, Search } from 'lucide-react';

export default function MenuJadwal() {
  const [jadwal, setJadwal] = useState([]);
  const [masterCabang, setMasterCabang] = useState([]);
  const [cariCabang, setCariCabang] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const [form, setForm] = useState({
    kode_toko: '',
    nama_toko: '',
    jenis_so: 'Visit SO',
    tanggal_plan: '',
    tanggal_selesai: '',
    status: 'Planned',
    approval_status: 'Pending'
  });

  const loadData = async () => {
    const { data: dataJadwal } = await supabase
      .from('jadwal_so')
      .select('*')
      .order('tanggal_plan', { ascending: true });

    const { data: dataCabang } = await supabase
      .from('master_cabang')
      .select('kode_toko, nama_cabang, tipe_cabang')
      .order('nama_cabang', { ascending: true });

    if (dataJadwal) setJadwal(dataJadwal);
    if (dataCabang) setMasterCabang(dataCabang);
  };

  useEffect(() => {
    loadData();
  }, []);

  const pilihCabang = (cabang) => {
    setForm({
      ...form,
      kode_toko: cabang.kode_toko || '-',
      nama_toko: cabang.nama_cabang
    });
    setCariCabang(`${cabang.kode_toko ? cabang.kode_toko + ' - ' : ''}${cabang.nama_cabang}`);
    setShowDropdown(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nama_toko) {
      alert('Silakan pilih cabang terlebih dahulu dari daftar pencarian!');
      return;
    }
    const payload = {
      ...form,
      periode: form.tanggal_plan ? form.tanggal_plan.slice(0, 7) : '2027-01',
      minggu_ke: 'SO Schedule',
      tanggal_selesai: form.tanggal_selesai || form.tanggal_plan
    };
    const { error } = await supabase.from('jadwal_so').insert([payload]);
    if (!error) {
      alert('Jadwal SO berhasil ditambahkan!');
      setForm({ ...form, kode_toko: '', nama_toko: '', tanggal_plan: '', tanggal_selesai: '' });
      setCariCabang('');
      loadData();
    } else {
      alert('Gagal menyimpan: ' + error.message);
    }
  };

  const ubahStatus = async (id, statusBaru) => {
    const updateData = { status: statusBaru };
    if (statusBaru === 'Done') {
      updateData.tanggal_aktual = new Date().toISOString().split('T')[0];
    }
    await supabase.from('jadwal_so').update(updateData).eq('id', id);
    loadData();
  };

  const ubahApproval = async (id, approvalBaru) => {
    await supabase.from('jadwal_so').update({ approval_status: approvalBaru }).eq('id', id);
    loadData();
  };

  const hapusJadwal = async (id, namaToko) => {
    if (!window.confirm(`Hapus jadwal SO untuk "${namaToko}"?`)) return;
    const { error } = await supabase.from('jadwal_so').delete().eq('id', id);
    if (!error) {
      loadData();
    } else {
      alert('Gagal menghapus: ' + error.message);
    }
  };

  const hitungDurasi = (mulai, selesai) => {
    if (!mulai) return '-';
    const d1 = new Date(mulai);
    const d2 = new Date(selesai || mulai);
    const diffHari = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
    return `${diffHari > 0 ? diffHari : 1} Hari`;
  };

  const filteredCabang = masterCabang.filter(c =>
    (c.nama_cabang || '').toLowerCase().includes(cariCabang.toLowerCase()) ||
    (c.kode_toko || '').toLowerCase().includes(cariCabang.toLowerCase())
  );

  const totalToko = jadwal.length;
  const totalDone = jadwal.filter(j => j.status === 'Done').length;
  const persenKunjungan = totalToko > 0 ? Math.round((totalDone / totalToko) * 100) : 0;

  const gridCols = '1.8fr 95px 95px 65px 85px 125px 100px 45px';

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

          <div style={{ position: 'relative' }}>
            <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '4px' }}>
              Cari Kode / Nama Cabang *
            </label>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0 8px', background: '#fff' }}>
              <Search size={15} color="#64748b" />
              <input
                placeholder="Ketik kode atau nama toko..."
                value={cariCabang}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setCariCabang(e.target.value);
                  setShowDropdown(true);
                }}
                style={{ width: '100%', padding: '8px', border: 'none', outline: 'none', fontSize: '13px' }}
              />
            </div>

            {showDropdown && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, maxHeight: '210px', overflowY: 'auto', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', boxShadow: '0 8px 20px rgba(0,0,0,0.12)', zIndex: 20, marginTop: '4px' }}>
                {filteredCabang.length === 0 ? (
                  <div style={{ padding: '10px', fontSize: '12px', color: '#64748b' }}>
                    Cabang tidak ditemukan di Master Source.
                  </div>
                ) : (
                  filteredCabang.map((c, i) => (
                    <div
                      key={i}
                      onClick={() => pilihCabang(c)}
                      style={{ padding: '8px 12px', fontSize: '12.5px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', background: form.nama_toko === c.nama_cabang ? '#eff6ff' : '#fff' }}
                    >
                      <div style={{ fontWeight: '700', color: '#0f172a' }}>{c.nama_cabang}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>{c.kode_toko || '-'} • {c.tipe_cabang}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {form.nama_toko && (
            <div style={{ background: '#eff6ff', padding: '8px 10px', borderRadius: '6px', fontSize: '12px', color: '#1e40af', border: '1px solid #bfdbfe' }}>
              Terpilih: <b>{form.nama_toko}</b> ({form.kode_toko})
            </div>
          )}

          <div>
            <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}>Type SO</label>
            <select value={form.jenis_so} onChange={e => setForm({ ...form, jenis_so: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }}>
              <option value="Visit SO">Visit SO</option>
              <option value="Self SO">Self SO</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}>Tanggal Mulai *</label>
              <input type="date" value={form.tanggal_plan} onChange={e => setForm({ ...form, tanggal_plan: e.target.value })} required style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '12.5px' }} />
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: '600', color: '#475569' }}>Tanggal Selesai</label>
              <input type="date" value={form.tanggal_selesai} min={form.tanggal_plan} onChange={e => setForm({ ...form, tanggal_selesai: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '12.5px' }} />
            </div>
          </div>

          <button type="submit" style={{ background: '#2563eb', color: '#fff', padding: '10px', borderRadius: '6px', border: 'none', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '13px' }}>
            <Plus size={18} /> Simpan Jadwal SO
          </button>
        </form>

        <div style={{ background: '#fff', padding: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <h3 style={{ fontWeight: 'bold', fontSize: '16px', marginBottom: '12px' }}>Daftar Jadwal SO ({jadwal.length} Toko)</h3>
          <div style={{ minWidth: '790px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: gridCols, background: '#f1f5f9', padding: '10px', fontSize: '12px', fontWeight: 'bold', color: '#334155', borderRadius: '6px', gap: '6px' }}>
              <div>Store</div>
              <div>Start Date</div>
              <div>Due Date</div>
              <div>Duration</div>
              <div>Type</div>
              <div>Status</div>
              <div>Approval</div>
              <div>Hapus</div>
            </div>

            {jadwal.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                Belum ada jadwal SO. Pilih cabang di form sebelah kiri untuk membuat jadwal.
              </div>
            ) : (
              jadwal.map(item => (
                <div key={item.id} style={{ display: 'grid', gridTemplateColumns: gridCols, padding: '10px', fontSize: '13px', borderBottom: '1px solid #e2e8f0', alignItems: 'center', gap: '6px' }}>
                  <div>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{item.nama_toko}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{item.kode_toko}</div>
                  </div>
                  <div style={{ fontSize: '12px' }}>{item.tanggal_plan}</div>
                  <div style={{ fontSize: '12px' }}>{item.tanggal_selesai || item.tanggal_plan}</div>
                  <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>{hitungDurasi(item.tanggal_plan, item.tanggal_selesai)}</div>
                  <div>
                    <span style={{ background: '#eef2ff', color: '#4f46e5', padding: '3px 7px', borderRadius: '6px', fontSize: '11px', fontWeight: '600' }}>
                      {item.jenis_so}
                    </span>
                  </div>
                  <div>
                    <select
                      value={item.status}
                      onChange={e => ubahStatus(item.id, e.target.value)}
                      style={{ width: '100%', padding: '5px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600', background: item.status === 'Done' ? '#dcfce7' : item.status === 'On-Progress' ? '#fef9c3' : '#f8fafc' }}
                    >
                      <option value="Planned">Plan</option>
                      <option value="On-Progress">On Progress</option>
                      <option value="Done">Done</option>
                      <option value="Pending Review">Pending Review</option>
                    </select>
                  </div>
                  <div>
                    <select
                      value={item.approval_status || 'Pending'}
                      onChange={e => ubahApproval(item.id, e.target.value)}
                      style={{ width: '100%', padding: '5px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700', background: item.approval_status === 'CEO' ? '#dbeafe' : item.approval_status && item.approval_status !== 'Pending' ? '#fef3c7' : '#f8fafc', color: '#0f172a' }}
                    >
                      <option value="Pending">Pending</option>
                      <option value="IC">IC</option>
                      <option value="SK">SK</option>
                      <option value="SM">SM</option>
                      <option value="SOM">SOM</option>
                      <option value="CEO">CEO</option>
                    </select>
                  </div>
                  <div>
                    <button
                      onClick={() => hapusJadwal(item.id, item.nama_toko)}
                      style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' }}
                      title="Hapus Jadwal"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
