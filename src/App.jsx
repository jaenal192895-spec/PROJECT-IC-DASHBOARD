import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Store,
  Calendar,
  FileSpreadsheet,
  CheckCircle2,
  SlidersHorizontal,
  FileText,
  Menu,
  X,
} from 'lucide-react';
import MenuDashboard from './MenuDashboard';
import MenuSource from './MenuSource';
import MenuJadwal from './MenuJadwal';
import MenuHasil from './MenuHasil';
import MenuCompleted from './MenuCompleted';
import MenuAdjustment from './MenuAdjustment';
import MenuDokumen from './MenuDokumen';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard & KPIs', icon: LayoutDashboard },
    { id: 'source', label: 'Master Source (Toko)', icon: Store },
    { id: 'jadwal', label: 'Jadwal SO', icon: Calendar },
    { id: 'hasil', label: 'Hasil Stock Opname', icon: FileSpreadsheet },
    { id: 'completed', label: 'Completed Hasil SO', icon: CheckCircle2 },
    { id: 'adjustment', label: 'Stock Adjustment', icon: SlidersHorizontal },
    { id: 'dokumen', label: 'Berita Acara & SOP', icon: FileText },
  ];

  const handleSelectMenu = (id) => {
    setActiveTab(id);
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  const activeMenuObj = menuItems.find((m) => m.id === activeTab);

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, system-ui, sans-serif', position: 'relative' }}>
      {/* Overlay gelap saat sidebar dibuka di HP */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            zIndex: 40,
          }}
        />
      )}

      {/* Sidebar Navigasi */}
      <aside
        style={{
          width: '250px',
          minWidth: '250px',
          backgroundColor: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          padding: '20px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          position: isMobile ? 'fixed' : 'sticky',
          top: 0,
          left: 0,
          bottom: 0,
          height: '100vh',
          zIndex: 50,
          transform: isMobile ? (sidebarOpen ? 'translateX(0)' : 'translateX(-100%)') : 'translateX(0)',
          transition: 'transform 0.25s ease-in-out',
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px 18px', borderBottom: '1px solid #f1f5f9', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#4f46e5', color: '#fff', fontWeight: '800', fontSize: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              IC
            </div>
            <div>
              <div style={{ fontWeight: '800', fontSize: '15px', color: '#0f172a', lineHeight: '1.2' }}>IC Dashboard</div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>Inventory Control 2027</div>
            </div>
          </div>

          {isMobile && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: '#475569' }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectMenu(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '11px 14px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: isActive ? '#4f46e5' : 'transparent',
                color: isActive ? '#ffffff' : '#475569',
                fontWeight: isActive ? '700' : '600',
                fontSize: '13.5px',
                cursor: 'pointer',
                textAlign: 'left',
                width: '100%',
                transition: 'all 0.15s',
              }}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Area Konten Utama */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Top Bar khusus tampilan HP dengan tombol buka menu (☰) */}
        {isMobile && (
          <header
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 30,
              backgroundColor: '#ffffff',
              borderBottom: '1px solid #e2e8f0',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                style={{
                  backgroundColor: '#4f46e5',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <Menu size={20} />
              </button>
              <div>
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>
                  {activeMenuObj?.label || 'IC Dashboard'}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Inventory Control 2027</div>
              </div>
            </div>
          </header>
        )}

        <main style={{ flex: 1, width: '100%', overflowX: 'hidden' }}>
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
