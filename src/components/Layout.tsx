import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkStyle = (path: string) => `
    px-4 py-3 rounded-xl flex items-center gap-3 transition-all duration-300 group
    ${location.pathname === path 
      ? 'bg-indigo-500/20 text-indigo-300 font-medium' 
      : 'text-slate-400 hover:bg-white/5 hover:text-white'
    }
  `;

  return (
    <div className="flex h-screen bg-[#070b14] text-slate-200 font-sans selection:bg-indigo-500/30">
      
      {/* Sidebar Navigation */}
      <aside className="w-64 backdrop-blur-3xl bg-slate-900/40 border-r border-white/5 p-6 flex flex-col justify-between z-20">
        <div>
          <div className="flex items-center gap-3 mb-10">
             {/* Logo */}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="font-bold text-white text-lg tracking-wider">OP</span>
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400 tracking-tight">
              OfficeOS
            </h1>
          </div>
          
          <nav className="flex flex-col gap-2">
            <Link to="/employee" className={navLinkStyle('/employee')}>
              <span className="opacity-80">📊</span>
              <span className="group-hover:translate-x-1 transition-transform">My Dashboard</span>
            </Link>
            
            {(user?.role === 'Admin' || user?.role === 'Finance') && (
              <Link to="/finance" className={navLinkStyle('/finance')}>
                <span className="opacity-80">💰</span>
                <span className="group-hover:translate-x-1 transition-transform">Ledger</span>
              </Link>
            )}
            {/* Future HR Link */}
            {(user?.role === 'Admin' || user?.role === 'HR') && (
              <Link to="/hr" className={navLinkStyle('/hr')}>
                <span className="opacity-80">👥</span>
                <span className="group-hover:translate-x-1 transition-transform">Directory</span>
              </Link>
            )}
          </nav>
        </div>
        
        {/* User Card & Logout */}
        <div className="border-t border-white/5 pt-6">
          <div className="flex items-center gap-3 mb-5 px-2">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center shadow-inner border border-white/10 text-sm font-semibold">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div>
              <p className="text-sm font-medium text-white truncate max-w-[120px]">{user?.name}</p>
              <p className="text-xs text-indigo-400">{user?.role}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full py-2.5 px-4 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 hover:text-red-300 transition-all font-medium text-sm flex items-center justify-center gap-2"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Screen Surface */}
      <main className="flex-1 overflow-y-auto w-full p-8 relative">
        {/* Dynamic Abstract Background Glows */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] -z-10 pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-purple-600/10 rounded-full blur-[120px] -z-10 pointer-events-none" />
        
        <div className="max-w-6xl mx-auto h-full z-10 animate-in fade-in duration-700">
          <Outlet />
        </div>
      </main>

    </div>
  );
};
