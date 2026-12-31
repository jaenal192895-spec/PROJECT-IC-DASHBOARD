import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, Store, Calendar, FileSpreadsheet, CheckCircle2,
  SlidersHorizontal, FileText, Menu, X, Lock, User, LogOut, Eye, EyeOff, UserCheck
} from 'lucide-react';
import { supabase } from './supabase';
import MenuDashboard from './MenuDashboard';
import MenuSource from './MenuSource';
import MenuJadwal from './MenuJadwal';
import MenuHasil from './MenuHasil';
import MenuCompleted from './MenuCompleted';
import MenuAdjustment from './MenuAdjustment';
import MenuDokumen from './MenuDokumen';

const DEFAULT_TEAM_ACCOUNTS = [
  { username: 'Inventorycontrol', password: '87654321', nama_lengkap: 'Inventory Control', role: 'Admin IC' },
];

export const DAFTAR_PIC_IC = ['Jaenal Abidin', 'Reza Fahmi', 'Rio Rangga'];

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ic_dashboard_user') || sessionStorage.getItem('ic_dashboard_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [selectedPic, setSelectedPic] = useState('Jaenal Abidin');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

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

  const simpanSesiLogin = (userObj) => {
    if (rememberMe) {
      localStorage.setItem('ic_dashboard_user', JSON.stringify(userObj));
      sessionStorage.removeItem('ic_dashboard_user');
    } else {
      sessionStorage.setItem('ic_dashboard_user', JSON.stringify(userObj));
      localStorage.removeItem('ic_dashboard_user');
    }
    setCurrentUser(userObj);
  };

  const handleGantiPicAktif = (namaPicBaru) => {
    if (!currentUser) return;
    const updated = { ...currentUser, nama: namaPicBaru };
    if (localStorage.getItem('ic_dashboard_user')) localStorage.setItem('ic_dashboard_user', JSON.stringify(updated));
    if (sessionStorage.getItem('ic_dashboard_user')) sessionStorage.setItem('ic_dashboard_user', JSON.stringify(updated));
    setCurrentUser(updated);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const uname = loginUser.trim().toLowerCase();
    const pwd = loginPass.trim();
    if (!uname || !pwd) {
      setLoginError('Masukkan Username dan Password terlebih dahulu.');
      return;
    }

    setLoginLoading(true);
    try {
      const { data, error } = await supabase
        .from('users_ic')
        .select('*')
        .ilike('username', uname)
        .eq('password', pwd)
        .maybeSingle();

      if (!error && data) {
        simpanSesiLogin({ username: data.username, nama: selectedPic, role: 'Team Inventory Control' });
        setLoginLoading(false);
        return;
      }

      const fallback = DEFAULT_TEAM_ACCOUNTS.find((a) => a.username.toLowerCase() === uname && a.password === pwd);
      if (fallback) {
        simpanSesiLogin({ username: fallback.username, nama: selectedPic, role: 'Team Inventory Control' });
      } else {
        setLoginError('Username atau Password salah!');
      }
    } catch {
      setLoginError('Terjadi kendala saat memeriksa akun.');
    }
    setLoginLoading(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('ic_dashboard_user');
    sessionStorage.removeItem('ic_dashboard_user');
    setCurrentUser(null);
    setLoginUser('');
    setLoginPass('');
    setSidebarOpen(false);
  };
  if (!currentUser) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f1f5f9', padding: '16px', fontFamily: 'Inter, system-ui, sans-serif' }}>
        <div style={{ width: '100%', maxWidth: '400px', backgroundColor: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '28px 24px', boxShadow: '0 10px 25px rgba(15,23,42,0.06)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: '20px' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#4f46e5', color: '#fff', fontWeight: '800', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px' }}>IC</div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', margin: '0 0 4px' }}>Login IC Dashboard</h1>
            <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>Inventory Control 2027 · Pilih Nama PIC Anda</p>
          </div>

          {loginError && (
            <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '12.5px', fontWeight: '600', padding: '10px', borderRadius: '8px', marginBottom: '14px', textAlign: 'center' }}>{loginError}</div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '5px' }}>Nama Petugas / PIC *</label>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0 10px', backgroundColor: '#eff6ff' }}>
                <UserCheck size={16} color="#2563eb" />
                <select value={selectedPic} onChange={(e) => setSelectedPic(e.target.value)} style={{ width: '100%', padding: '10px 8px', border: 'none', outline: 'none', fontSize: '13.5px', fontWeight: '700', color: '#1e3a8a', backgroundColor: 'transparent', cursor: 'pointer' }}>
                  {DAFTAR_PIC_IC.map((nama) => (<option key={nama} value={nama}>{nama}</option>))}
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '5px' }}>Username</label>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0 10px', backgroundColor: '#fff' }}>
                <User size={16} color="#94a3b8" />
                <input type="text" placeholder="Masukkan username..." value={loginUser} onChange={(e) => setLoginUser(e.target.value)} style={{ width: '100%', padding: '10px 8px', border: 'none', outline: 'none', fontSize: '13.5px' }} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '5px' }}>Password</label>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0 10px', backgroundColor: '#fff' }}>
                <Lock size={16} color="#94a3b8" />
                <input type={showPass ? 'text' : 'password'} placeholder="Masukkan password..." value={loginPass} onChange={(e) => setLoginPass(e.target.value)} style={{ width: '100%', padding: '10px 8px', border: 'none', outline: 'none', fontSize: '13.5px' }} />
                <button type="button" onClick={() => setShowPass(!showPass)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', display: 'flex' }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', color: '#334155', fontWeight: '600' }}>
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} style={{ width: '15px', height: '15px', accentColor: '#4f46e5' }} />
              <span>Ingat saya (Tetap masuk di perangkat ini)</span>
            </label>

            <button type="submit" disabled={loginLoading} style={{ width: '100%', backgroundColor: '#4f46e5', color: '#fff', border: 'none', padding: '11px', borderRadius: '8px', fontWeight: '700', fontSize: '14px', cursor: 'pointer' }}>
              {loginLoading ? 'Memeriksa Akun...' : `Masuk sebagai ${selectedPic}`}
            </button>
          </form>
        </div>
      </div>
    );
  }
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
    if (isMobile) setSidebarOpen(false);
  };

  const activeMenuObj = menuItems.find((m) => m.id === activeTab);

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, system-ui, sans-serif', position: 'relative' }}>
      {isMobile && sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.5)', zIndex: 40 }} />
      )}

      <aside style={{ width: '245px', minWidth: '245px', backgroundColor: '#fff', borderRight: '1px solid #e2e8f0', padding: '16px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: isMobile ? 'fixed' : 'sticky', top: 0, left: 0, bottom: 0, height: '100vh', boxSizing: 'border-box', zIndex: 50, transform: isMobile ? (sidebarOpen ? 'translateX(0)' : 'translateX(-100%)') : 'translateX(0)', transition: 'transform 0.25s ease-in-out', overflowY: 'auto' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 6px 12px', borderBottom: '1px solid #f1f5f9', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '9px', backgroundColor: '#4f46e5', color: '#fff', fontWeight: '800', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>IC</div>
              <div>
                <div style={{ fontWeight: '800', fontSize: '14.5px', color: '#0f172a' }}>IC Dashboard</div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>Inventory Control 2027</div>
              </div>
            </div>
            {isMobile && (
              <button type="button" onClick={() => setSidebarOpen(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer', color: '#475569' }}>
                <X size={18} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button key={item.id} type="button" onClick={() => handleSelectMenu(item.id)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', borderRadius: '9px', border: 'none', backgroundColor: isActive ? '#4f46e5' : 'transparent', color: isActive ? '#fff' : '#475569', fontWeight: isActive ? '700' : '600', fontSize: '13px', cursor: 'pointer', textAlign: 'left', width: '100%' }}>
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
          <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
            <div style={{ fontSize: '9.5px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>PIC Aktif Mengerjakan</div>
            <select value={currentUser.nama} onChange={(e) => handleGantiPicAktif(e.target.value)} style={{ width: '100%', padding: '5px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '800', color: '#0f172a', backgroundColor: '#fff', marginBottom: '8px', cursor: 'pointer' }}>
              {DAFTAR_PIC_IC.map((nama) => (<option key={nama} value={nama}>{nama}</option>))}
            </select>
            <button type="button" onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '7px', borderRadius: '7px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}>
              <LogOut size={13} /> Keluar (Logout)
            </button>
          </div>
        </div>
      </aside>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {isMobile && (
          <header style={{ position: 'sticky', top: 0, zIndex: 30, backgroundColor: '#fff', borderBottom: '1px solid #e2e8f0', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button type="button" onClick={() => setSidebarOpen(true)} style={{ backgroundColor: '#4f46e5', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 10px', display: 'flex', cursor: 'pointer' }}>
                <Menu size={20} />
              </button>
              <div>
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{activeMenuObj?.label || 'IC Dashboard'}</div>
                <div style={{ fontSize: '11px', color: '#4f46e5', fontWeight: '600' }}>PIC: {currentUser.nama}</div>
              </div>
            </div>
            <button type="button" onClick={handleLogout} style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '8px', padding: '6px 10px', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}>
              Keluar
            </button>
          </header>
        )}

                <main className="ic-main-content" style={{ flex: 1, width: '100%', overflowX: 'hidden' }}>
          {activeTab === 'dashboard' && <MenuDashboard currentUser={currentUser} />}
          {activeTab === 'source' && <MenuSource currentUser={currentUser} />}
          {activeTab === 'jadwal' && <MenuJadwal currentUser={currentUser} />}
          {activeTab === 'hasil' && <MenuHasil currentUser={currentUser} />}
          {activeTab === 'completed' && <MenuCompleted currentUser={currentUser} />}
          {activeTab === 'adjustment' && <MenuAdjustment currentUser={currentUser} />}
          {activeTab === 'dokumen' && <MenuDokumen currentUser={currentUser} />}
        </main>
      </div>
    </div>
  );
}
