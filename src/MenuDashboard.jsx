import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import {
  Building2, CheckCircle2, MapPin, UserCheck, Award,
  AlertTriangle, Clock, RefreshCw, Search, AlertCircle
} from 'lucide-react';

export default function MenuDashboard() {
  const [cabang, setCabang] = useState([]);
  const [jadwal, setJadwal] = useState([]);
  const [hasil, setHasil] = useState([]);
  const [selectedTokos, setSelectedTokos] = useState([]);
  const [filterPeriode, setFilterPeriode] = useState('ALL');
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const { data: dCabang } = await supabase.from('master_cabang').select('*').order('nama_cabang', { ascending: true });
    const { data: dJadwal } = await supabase.from('jadwal_so').select('*').order('tanggal_plan', { ascending: true });

    let allHasil = [];
    for (let i = 0; i < 6; i++) {
      const { data } = await supabase.from('hasil_so').select('*').range(i * 1000, i * 1000 + 999);
      if (data && data.length > 0) {
        allHasil = [...allHasil, ...data];
        if (data.length < 1000) break;
      } else break;
    }

    if (dCabang) setCabang(dCabang);
    if (dJadwal) {
      setJadwal(dJadwal);
      const allUniqueNames = [...new Set(dJadwal.map(j => (j.nama_toko || '').trim().toUpperCase()).filter(Boolean))];
      setSelectedTokos(allUniqueNames);
    }
    setHasil(allHasil);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const jadwalAktif = filterPeriode === 'ALL' ? jadwal : jadwal.filter(j => j.periode === filterPeriode);

  const filteredJadwal = jadwalAktif.filter(item => {
    const mSearch = (item.nama_toko || '').toLowerCase().includes(search.toLowerCase()) || (item.kode_toko || '').toLowerCase().includes(search.toLowerCase());
    const mJenis = filterJenis === 'ALL' ? true : (item.jenis_so || '').toLowerCase().includes(filterJenis.toLowerCase());
    const mStatus = filterStatus === 'ALL' ? true : item.status === filterStatus;
    return mSearch && mJenis && mStatus;
  });

  const visibleTokoKeys = [...new Set(filteredJadwal.map(j => (j.nama_toko || '').trim().toUpperCase()).filter(Boolean))];
  const isAllSelected = visibleTokoKeys.length > 0 && visibleTokoKeys.every(k => selectedTokos.includes(k));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedTokos(prev => prev.filter(k => !visibleTokoKeys.includes(k)));
    } else {
      setSelectedTokos(prev => [...new Set([...prev, ...visibleTokoKeys])]);
    }
  };

  const toggleSelectToko = (namaToko) => {
    const key = (namaToko || '').trim().toUpperCase();
    setSelectedTokos(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const selectedSet = new Set(selectedTokos);
  const allScheduledSet = new Set(jadwalAktif.map(j => (j.nama_toko || '').trim().toUpperCase()));
  const isFullAllMode = allScheduledSet.size > 0 && allScheduledSet.size === selectedSet.size && [...allScheduledSet].every(k => selectedSet.has(k));

  // Filter data KPI berdasarkan toko yang dicentang
  const cabangTampil = isFullAllMode
    ? cabang
    : cabang.filter(c => selectedSet.has((c.nama_cabang || '').trim().toUpperCase()));

  const jadwalTampil = jadwalAktif.filter(j => selectedSet.has((j.nama_toko || '').trim().toUpperCase()));
  const hasilTampil = hasil.filter(h => selectedSet.has((h.nama_toko || '').trim().toUpperCase()));

  const totalCabang = cabangTampil.length;
  const countBoutique = cabangTampil.filter(c => (c.tipe_cabang || '').toUpperCase().includes('BOUTIQUE')).length;
  const countDept = cabangTampil.filter(c => (c.tipe_cabang || '').toUpperCase().includes('DEPT')).length;
  const countWh = cabangTampil.filter(c => (c.tipe_cabang || '').toUpperCase().includes('WAREHOUSE')).length;

  const uniqueTokoHasil = [...new Set(hasilTampil.map(h => h.nama_toko).filter(Boolean))];
  const completedSO = uniqueTokoHasil.length;
  const pctCompleted = totalCabang > 0 ? ((completedSO / totalCabang) * 100).toFixed(1) : '0.0';

  const visitJadwal = jadwalTampil.filter(j => (j.jenis_so || '').toLowerCase().includes('visit'));
  const visitDone = visitJadwal.filter(j => j.status === 'Done').length;
  const pctVisit = totalCabang > 0 ? ((visitDone / totalCabang) * 100).toFixed(1) : '0.0';

  const selfJadwal = jadwalTampil.filter(j => (j.jenis_so || '').toLowerCase().includes('self'));
  const selfDone = selfJadwal.filter(j => j.status === 'Done').length;
  const pctSelf = totalCabang > 0 ? ((selfDone / totalCabang) * 100).toFixed(1) : '0.0';

  const totalActual = hasilTampil.reduce((s, r) => s + Number(r.qty_fisik || 0), 0);
  const totalSystem = hasilTampil.reduce((s, r) => s + Number(r.qty_sistem || 0), 0);
  const accNum = totalSystem > 0 ? (totalActual / totalSystem) * 100 : 0;
  const avgAccuracy = totalSystem > 0 ? `${accNum.toFixed(2)}%` : 'N/A';
  const isAccGood = accNum >= 98;

  const totalValueUnitAll = hasilTampil.reduce((s, r) => s + Number(r.harga_satuan || 0), 0);
  const totalNetDiffValue = hasilTampil.reduce((s, r) => {
    const d = Number(r.qty_fisik || 0) - Number(r.qty_sistem || 0);
    const v = Number(r.harga_satuan || 0);
    return s + (r.selisih_value !== undefined && r.selisih_value !== null ? Number(r.selisih_value) : d * v);
  }, 0);

  const discNum = totalValueUnitAll > 0 ? (totalNetDiffValue / totalValueUnitAll) * 100 : 0;
  const avgDiscrepancy = totalValueUnitAll > 0 ? `${discNum.toFixed(2)}%` : 'N/A';
  const isDiscGood = Math.abs(discNum) <= 0.3;

  const upcomingPlan = jadwalTampil.filter(j => j.status === 'Planned' || j.status === 'On-Progress').length;
  const listPeriode = [...new Set(jadwal.map(j => j.periode).filter(Boolean))];

  const cabangBelumTerjadwal = cabang.filter(c => !allScheduledSet.has((c.nama_cabang || '').trim().toUpperCase()));

  const cardStyle = { background: '#fff', padding: '15px', borderRadius: '12px', border: '1px solid #e2e8f0' };
  const headCard = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: '700', color: '#64748b' };
  return (
    <div style={{ padding: '24px', background: '#f8fafc', minHeight: '100%' }}>
      <div style={{ background: '#fff', padding: '18px 24px', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
            <Building2 size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
              <span style={{ background: '#eef2ff', color: '#4f46e5', fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px' }}>ANNUAL AUDIT</span>
              <span style={{ fontSize: '12px', color: '#64748b' }}>Owner: <b>Jaenal IC</b></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', margin: 0 }}>Stock Opname Project</h1>
              <span style={{ background: '#f1f5f9', color: '#475569', fontSize: '12px', fontWeight: '700', padding: '3px 10px', borderRadius: '8px' }}>TARGET 2X VISIT SO / TAHUN</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <select value={filterPeriode} onChange={e => setFilterPeriode(e.target.value)} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', background: '#fff' }}>
            <option value="ALL">Semua Periode</option>
            {listPeriode.map((p, i) => <option key={i} value={p}>{p}</option>)}
          </select>
          <button onClick={loadData} style={{ background: '#4f46e5', color: '#fff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh Data
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '12px', marginBottom: '18px' }}>
        <div style={cardStyle}>
          <div style={headCard}><span>TOTAL CABANG</span><Building2 size={15} color="#6366f1" /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a', margin: '6px 0' }}>{totalCabang}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>{countBoutique} Boutique, {countDept} Dept Store, {countWh} WH</div>
        </div>

        <div style={cardStyle}>
          <div style={headCard}><span>COMPLETED SO</span><CheckCircle2 size={15} color="#16a34a" /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#16a34a', margin: '6px 0' }}>{completedSO}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>{pctCompleted}% of total audits</div>
        </div>

        <div style={cardStyle}>
          <div style={headCard}><span>VISIT SO RESULT</span><MapPin size={15} color="#0284c7" /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#0284c7', margin: '6px 0' }}>{pctVisit}%</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>{visitDone}/{totalCabang} Done ({pctVisit}% plan)</div>
        </div>

        <div style={cardStyle}>
          <div style={headCard}><span>SELF SO RESULT</span><UserCheck size={15} color="#0d9488" /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#0d9488', margin: '6px 0' }}>{pctSelf}%</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>{selfDone}/{totalCabang} Done ({pctSelf}% plan)</div>
        </div>

        <div style={cardStyle}>
          <div style={headCard}><span>AVG SO RESULT</span><Award size={15} color={isAccGood ? '#16a34a' : '#dc2626'} /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: isAccGood ? '#16a34a' : '#dc2626', margin: '6px 0' }}>{avgAccuracy}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>From {completedSO} total records audits</div>
        </div>

        <div style={cardStyle}>
          <div style={headCard}><span>AVG DISCREPANCY</span><AlertTriangle size={15} color={isDiscGood ? '#16a34a' : '#dc2626'} /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: isDiscGood ? '#16a34a' : '#dc2626', margin: '6px 0' }}>{avgDiscrepancy}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>
            Diff Value: Rp {totalNetDiffValue < 0 ? `-${Math.abs(totalNetDiffValue).toLocaleString('id-ID')}` : totalNetDiffValue.toLocaleString('id-ID')}
          </div>
        </div>

        <div style={cardStyle}>
          <div style={headCard}><span>UPCOMING PLAN</span><Clock size={15} color="#f59e0b" /></div>
          <div style={{ fontSize: '26px', fontWeight: '800', color: '#f59e0b', margin: '6px 0' }}>{upcomingPlan}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>Dates scheduled</div>
        </div>
      </div>

      <div style={{ background: '#fff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '700', margin: 0, color: '#0f172a' }}>Monitoring Jadwal & Realisasi Stock Opname</h3>
            <span style={{ background: '#eff6ff', color: '#1d4ed8', fontSize: '11.5px', fontWeight: '700', padding: '3px 10px', borderRadius: '8px' }}>
              {isFullAllMode ? 'Semua Toko Terpilih' : `${selectedSet.size} Toko Dipilih`}
            </span>
            {!isFullAllMode && (
              <button onClick={() => setSelectedTokos([...allScheduledSet])} style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', padding: '3px 10px', borderRadius: '6px', fontSize: '11.5px', fontWeight: '600', cursor: 'pointer' }}>
                Pilih Semua
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <Search size={14} color="#94a3b8" />
              <input placeholder="Cari cabang..." value={search} onChange={e => setSearch(e.target.value)} style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12.5px' }} />
            </div>
            <select value={filterJenis} onChange={e => setFilterJenis(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600' }}>
              <option value="ALL">Semua Jenis SO</option>
              <option value="Visit">Visit SO</option>
              <option value="Self">Self SO</option>
            </select>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600' }}>
              <option value="ALL">Semua Status</option>
              <option value="Planned">Planned</option>
              <option value="On-Progress">On-Progress</option>
              <option value="Done">Done</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '800px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '42px 95px 2fr 100px 115px 115px 100px', background: '#1e3a5f', color: '#fff', padding: '10px 12px', fontSize: '12px', fontWeight: 'bold', borderRadius: '6px 6px 0 0', alignItems: 'center' }}>
              <div style={{ textAlign: 'center' }}>
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                  title="Ceklis / Hapus Ceklis Semua"
                  style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                />
              </div>
              <div>Kode Toko</div>
              <div>Nama Cabang</div>
              <div>Jenis SO</div>
              <div>Start Date</div>
              <div>Due Date</div>
              <div style={{ textAlign: 'center' }}>Status</div>
            </div>
            {filteredJadwal.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>Belum ada jadwal SO sesuai filter.</div>
            ) : (
              filteredJadwal.map((j, idx) => {
                const isChecked = selectedSet.has((j.nama_toko || '').trim().toUpperCase());
                const badge = j.status === 'Done'
                  ? { background: '#dcfce7', color: '#166534' }
                  : j.status === 'On-Progress'
                  ? { background: '#dbeafe', color: '#1e40af' }
                  : { background: '#fef3c7', color: '#92400e' };
                return (
                  <div
                    key={j.id || idx}
                    onClick={() => toggleSelectToko(j.nama_toko)}
                    style={{
                      display: 'grid', gridTemplateColumns: '42px 95px 2fr 100px 115px 115px 100px',
                      padding: '9px 12px', fontSize: '12.5px', borderBottom: '1px solid #f1f5f9',
                      alignItems: 'center', cursor: 'pointer',
                      background: isChecked ? '#f8fafc' : '#fff'
                    }}
                  >
                    <div style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectToko(j.nama_toko)}
                        style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                      />
                    </div>
                    <div style={{ fontWeight: '600', color: '#475569' }}>{j.kode_toko || '-'}</div>
                    <div style={{ fontWeight: '700', color: '#0f172a' }}>{j.nama_toko}</div>
                    <div>{j.jenis_so}</div>
                    <div>{j.tanggal_plan || '-'}</div>
                    <div>{j.tanggal_selesai || j.tanggal_plan || '-'}</div>
                    <div style={{ textAlign: 'center' }}>
                      <span style={{ ...badge, padding: '3px 10px', borderRadius: '10px', fontSize: '11px', fontWeight: '700' }}>{j.status}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div style={{ background: '#fff', padding: '18px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <AlertCircle size={18} color="#dc2626" />
          <h3 style={{ fontSize: '15px', fontWeight: '700', margin: 0, color: '#0f172a' }}>
            Daftar Cabang Belum Terjadwal SO ({cabangBelumTerjadwal.length} Cabang)
          </h3>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '640px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '50px 100px 120px 2fr 160px', background: '#fef2f2', color: '#991b1b', padding: '9px 12px', fontSize: '12px', fontWeight: 'bold', borderRadius: '6px 6px 0 0', borderBottom: '1px solid #fecaca' }}>
              <div>No</div>
              <div>Kode Toko</div>
              <div>Tipe Cabang</div>
              <div>Nama Cabang</div>
              <div>Task Owner</div>
            </div>
            {cabangBelumTerjadwal.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: '#16a34a', fontSize: '13px', fontWeight: '600' }}>
                Seluruh cabang sudah terjadwal SO.
              </div>
            ) : (
              cabangBelumTerjadwal.map((c, i) => (
                <div key={c.id || i} style={{ display: 'grid', gridTemplateColumns: '50px 100px 120px 2fr 160px', padding: '8px 12px', fontSize: '12.5px', borderBottom: '1px solid #f1f5f9', alignItems: 'center' }}>
                  <div style={{ color: '#64748b' }}>{i + 1}</div>
                  <div style={{ fontWeight: '600' }}>{c.kode_toko || '-'}</div>
                  <div>{c.tipe_cabang}</div>
                  <div style={{ fontWeight: '700', color: '#0f172a' }}>{c.nama_cabang}</div>
                  <div style={{ color: '#475569' }}>{c.task_owner}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
