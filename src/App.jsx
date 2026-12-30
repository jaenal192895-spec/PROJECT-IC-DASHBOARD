import React, { useState } from 'react';
import MenuDashboard from './MenuDashboard';
import MenuSource from './MenuSource';
import MenuJadwal from './MenuJadwal';
import MenuHasil from './MenuHasil';
import MenuCompleted from './MenuCompleted';
import MenuAdjustment from './MenuAdjustment';
import MenuDokumen from './MenuDokumen';
import {
  LayoutDashboard, Store, CalendarDays, ClipboardList,
  CheckCircle2, SlidersHorizontal, FileText
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const menuList = [
    { id: 'dashboard', label: 'Dashboard & KPIs', icon: LayoutDashboard },
    { id: 'source', label: 'Master Source (Toko)', icon: Store },
    { id: 'jadwal', label: 'Jadwal SO', icon: CalendarDays },
    { id: 'hasil', label: 'Hasil Stock Opname', icon: ClipboardList },
    { id: 'completed', label: 'Completed Hasil SO', icon: CheckCircle2 },
    { id: 'adjustment', label: 'Stock Adjustment', icon: SlidersHorizontal },
    { id: 'dokumen', label: 'Berita Acara & SOP', icon: FileText }
  ];

  return (
    <div style={{ display: 'flex', height: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ width: '270px', backgroundColor: '#ffffff', color: '#0f172a', display: 'flex', flexDirection: 'column', borderRight: '1px solid #e2e8f0', flexShrink: 0 }}>
        <div style={{ padding: '22px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: '800', fontSize: '15px' }}>
            IC
          </div>
          <div>
            <h1 style={{ fontWeight: '800', fontSize: '16px', margin: 0, color: '#0f172a' }}>IC Dashboard</h1>
            <p style={{ fontSize: '11px', color: '#64748b', margin: 0, fontWeight: '600' }}>Inventory Control 2027</p>
          </div>
        </div>

        <nav style={{ flex: 1, padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: '6px', overflowY: 'auto' }}>
          {menuList.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  width: '100%', padding: '11px 14px', borderRadius: '8px', fontSize: '13.5px', fontWeight: 600,
                  border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left',
                  backgroundColor: active ? '#4f46e5' : 'transparent',
                  color: active ? '#ffffff' : '#334155'
                }}
              >
                <Icon size={18} /> {item.label}
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '16px 20px', borderTop: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>
          Logged in: <b style={{ color: '#0f172a' }}>Jaenal IC</b>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <header style={{ backgroundColor: '#ffffff', borderBottom: '1px solid #e2e8f0', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', flexShrink: 0 }}>
          <h2 style={{ fontSize: '17px', fontWeight: 'bold', color: '#0f172a', margin: 0 }}>Dashboard Inventory Control 2027</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#16a34a' }}></span>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>Supabase Connected</span>
          </div>
        </header>

        <main style={{ flex: 1, overflowY: 'auto' }}>
          {activeTab === 'dashboard' && <MenuDashboard />}
          {activeTab === 'source' && <MenuSource />}
          {activeTab === 'jadwal' && <MenuJadwal />}
          {activeTab === 'hasil' && <MenuHasil />}
          {activeTab === 'completed' && <MenuCompleted />}
          {activeTab === 'adjustment' && <MenuAdjustment />}
          {activeTab === 'dokumen' && <MenuDokumen />}
        </main>
      </div>
    </div>
  );
}
