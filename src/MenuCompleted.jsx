import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { TrendingUp, RefreshCw, Search } from 'lucide-react';

export default function MenuCompleted() {
  const [cabangList, setCabangList] = useState([]);
  const [hasilList, setHasilList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const [search, setSearch] = useState('');
  const [filterTipe, setFilterTipe] = useState('ALL');
  const [hanyaSudahSO, setHanyaSudahSO] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const { data: dCabang } = await supabase.from('master_cabang').select('*').order('nama_cabang', { ascending: true });
    const { data: dJadwal } = await supabase.from('jadwal_so').select('nama_toko, jenis_so, tanggal_plan, status').order('tanggal_plan', { ascending: false });

    let allHasil = [];
    for (let i = 0; i < 6; i++) {
      const { data } = await supabase.from('hasil_so').select('*').range(i * 1000, i * 1000 + 999);
      if (data && data.length > 0) {
        allHasil = [...allHasil, ...data];
        if (data.length < 1000) break;
      } else break;
    }

    if (dCabang) setCabangList(dCabang);
    if (dJadwal) setJadwalList(dJadwal);
    setHasilList(allHasil);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const normalisasiKategori = (raw) => {
    const k = String(raw || '').trim().toUpperCase();
    if (k.includes('LADIES') || k === 'L') return 'Ladies';
    if (k.includes('MENS') || k === 'MEN' || k === 'M') return 'Mens';
    if (k.includes('ACC')) return 'Acc';
    if (k.includes('BAG') || k.includes('S.BAG') || k.includes('SBAG')) return 'S.Bag';
    return null;
  };

  const formatTanggalSO = (rows, jadwalCabang) => {
    if (rows.length > 0) {
      const tgl = rows[0].tanggal_so || rows[0].created_at;
      if (tgl) {
        const d = new Date(tgl);
        if (!isNaN(d)) return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      }
    }
    if (jadwalCabang?.tanggal_plan) {
      const d = new Date(jadwalCabang.tanggal_plan);
      if (!isNaN(d)) return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return 'Belum SO';
  };

  const dataKartu = cabangList
    .map(cab => {
      const namaKey = (cab.nama_cabang || '').trim().toUpperCase();
      const rows = hasilList.filter(h => (h.nama_toko || '').trim().toUpperCase() === namaKey);
      const jadwalCabang = jadwalList.find(j => (j.nama_toko || '').trim().toUpperCase() === namaKey);

      const rekap = {
        Ladies: { sys: 0, act: 0 },
        Mens: { sys: 0, act: 0 },
        Acc: { sys: 0, act: 0 },
        'S.Bag': { sys: 0, act: 0 }
      };

      let totalSys = 0;
      let totalAct = 0;
      let totalValUnit = 0;
      let totalDiffVal = 0;

      rows.forEach(r => {
        const qSys = Number(r.qty_sistem || 0);
        const qAct = Number(r.qty_fisik || 0);
        const val = Number(r.harga_satuan || 0);
        const diffQty = qAct - qSys;
        const diffVal = r.selisih_value !== undefined && r.selisih_value !== null ? Number(r.selisih_value) : diffQty * val;

        totalSys += qSys;
        totalAct += qAct;
        totalValUnit += val;
        totalDiffVal += diffVal;

        const kat = normalisasiKategori(r.kategori);
        if (kat && rekap[kat]) {
          rekap[kat].sys += qSys;
          rekap[kat].act += qAct;
        }
      });

      const sudahSO = rows.length > 0;
      const accNum = totalSys > 0 ? (totalAct / totalSys) * 100 : 0;
      const discNum = totalValUnit > 0
        ? (totalDiffVal / totalValUnit) * 100
        : (totalSys > 0 ? ((totalAct - totalSys) / totalSys) * 100 : 0);

      return {
        id: cab.id,
        kodeToko: cab.kode_toko || '-',
        tipeCabang: cab.tipe_cabang || 'BOUTIQUE',
        namaCabang: cab.nama_cabang,
        taskOwner: cab.task_owner || 'IC Team',
        tanggalText: formatTanggalSO(rows, jadwalCabang),
        sudahSO,
        rekap,
        totalSys,
        totalAct,
        accNum,
        discNum
      };
    })
    .filter(item => {
      const mSearch =
        (item.namaCabang || '').toLowerCase().includes(search.toLowerCase()) ||
        (item.kodeToko || '').toLowerCase().includes(search.toLowerCase());
      const mTipe = filterTipe === 'ALL' ? true : (item.tipeCabang || '').toUpperCase().includes(filterTipe);
      const mStatus = hanyaSudahSO ? item.sudahSO : true;
      return mSearch && mTipe && mStatus;
    })
    .sort((a, b) => {
      if (a.sudahSO !== b.sudahSO) return a.sudahSO ? -1 : 1;
      return b.accNum - a.accNum;
    });

  const jumlahSudahSO = cabangList.filter(c =>
    hasilList.some(h => (h.nama_toko || '').trim().toUpperCase() === (c.nama_cabang || '').trim().toUpperCase())
  ).length;
  return (
    <div style={{ padding: '24px', background: '#f8fafc', minHeight: '100%' }}>
      <div style={{ background: '#fff', padding: '18px 24px', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '11px', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4f46e5' }}>
            <TrendingUp size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '19px', fontWeight: '800', color: '#0f172a', margin: 0 }}>
              Completed Stock Opname Result SO Accuracy
            </h1>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: '2px 0 0' }}>
              Detailed inventory match percentage & category breakdown per branch ({jumlahSudahSO} / {cabangList.length} Cabang Sudah SO)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '7px 11px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
            <Search size={14} color="#94a3b8" />
            <input placeholder="Cari cabang..." value={search} onChange={e => setSearch(e.target.value)} style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12.5px', width: '150px' }} />
          </div>

          <select value={filterTipe} onChange={e => setFilterTipe(e.target.value)} style={{ padding: '7px 11px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600', background: '#fff' }}>
            <option value="ALL">Semua Tipe</option>
            <option value="BOUTIQUE">Boutique</option>
            <option value="DEPT">Dept Store</option>
            <option value="WAREHOUSE">Warehouse</option>
          </select>

          <button
            onClick={() => setHanyaSudahSO(!hanyaSudahSO)}
            style={{
              padding: '7px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: '600', cursor: 'pointer',
              background: hanyaSudahSO ? '#dcfce7' : '#fff',
              color: hanyaSudahSO ? '#166534' : '#334155'
            }}
          >
            {hanyaSudahSO ? '✓ Hanya Sudah SO' : 'Tampilkan Semua'}
          </button>

          <button onClick={loadData} style={{ background: '#4f46e5', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '8px', fontWeight: '700', fontSize: '12.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Data
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
        {dataKartu.map(card => {
          const isBoutique = (card.tipeCabang || '').toUpperCase().includes('BOUTIQUE');
          const isWh = (card.tipeCabang || '').toUpperCase().includes('WAREHOUSE');
          const tipeBadge = isWh
            ? { background: '#fef3c7', color: '#92400e' }
            : isBoutique
            ? { background: '#e0e7ff', color: '#3730a3' }
            : { background: '#f3e8ff', color: '#6b21a8' };

          const isAccGood = card.accNum >= 98;
          const isDiscGood = Math.abs(card.discNum) <= 0.3;
          const totalDiff = card.totalAct - card.totalSys;

          return (
            <div
              key={card.id}
              style={{
                background: '#fff', borderRadius: '14px',
                border: card.sudahSO ? '1px solid #cbd5e1' : '1px dashed #cbd5e1',
                padding: '16px 18px', boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                opacity: card.sudahSO ? 1 : 0.78
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ ...tipeBadge, fontSize: '11px', fontWeight: '700', padding: '3px 9px', borderRadius: '6px' }}>
                  {card.tipeCabang}
                </span>
                <span style={{ background: '#f1f5f9', color: '#475569', fontSize: '11px', fontWeight: '600', padding: '3px 9px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  {card.sudahSO ? 'Appr: SOM' : 'Pending SO'}
                </span>
              </div>

              <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#0f172a', marginBottom: '2px' }}>{card.namaCabang}</div>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '12px' }}>{card.taskOwner} • {card.tanggalText}</div>

              <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '10px 12px', border: '1px solid #e2e8f0', marginBottom: '12px', fontSize: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 68px 68px 64px', fontWeight: '700', color: '#475569', paddingBottom: '5px', borderBottom: '1px solid #e2e8f0', marginBottom: '5px' }}>
                  <div>Category</div>
                  <div style={{ textAlign: 'right' }}>System</div>
                  <div style={{ textAlign: 'right' }}>Actual</div>
                  <div style={{ textAlign: 'right' }}>Diff</div>
                </div>

                {['Ladies', 'Mens', 'Acc', 'S.Bag'].map(kat => {
                  const diffKat = card.rekap[kat].act - card.rekap[kat].sys;
                  return (
                    <div key={kat} style={{ display: 'grid', gridTemplateColumns: '1fr 68px 68px 64px', padding: '3px 0', color: '#334155' }}>
                      <div style={{ fontWeight: '600' }}>{kat}</div>
                      <div style={{ textAlign: 'right', fontFamily: 'monospace' }}>{card.rekap[kat].sys.toLocaleString('id-ID')}</div>
                      <div style={{ textAlign: 'right', fontFamily: 'monospace' }}>{card.rekap[kat].act.toLocaleString('id-ID')}</div>
                      <div style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: diffKat < 0 ? '#dc2626' : diffKat > 0 ? '#16a34a' : '#64748b' }}>
                        {diffKat > 0 ? `+${diffKat.toLocaleString('id-ID')}` : diffKat.toLocaleString('id-ID')}
                      </div>
                    </div>
                  );
                })}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 68px 68px 64px', paddingTop: '6px', marginTop: '5px', borderTop: '1.5px solid #cbd5e1', fontWeight: '800', color: '#0f172a' }}>
                  <div>Total</div>
                  <div style={{ textAlign: 'right', fontFamily: 'monospace' }}>{card.totalSys.toLocaleString('id-ID')}</div>
                  <div style={{ textAlign: 'right', fontFamily: 'monospace' }}>{card.totalAct.toLocaleString('id-ID')}</div>
                  <div style={{ textAlign: 'right', fontFamily: 'monospace', color: totalDiff < 0 ? '#dc2626' : totalDiff > 0 ? '#16a34a' : '#0f172a' }}>
                    {totalDiff > 0 ? `+${totalDiff.toLocaleString('id-ID')}` : totalDiff.toLocaleString('id-ID')}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600' }}>Accuracy Result</div>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: !card.sudahSO ? '#94a3b8' : isAccGood ? '#16a34a' : '#dc2626' }}>
                    {card.sudahSO ? `${card.accNum.toFixed(2)}%` : '-'}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600' }}>Discrepancy</div>
                  <div style={{ fontSize: '18px', fontWeight: '800', color: !card.sudahSO ? '#94a3b8' : isDiscGood ? '#16a34a' : '#dc2626' }}>
                    {card.sudahSO ? `${card.discNum.toFixed(2)}%` : '-'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
