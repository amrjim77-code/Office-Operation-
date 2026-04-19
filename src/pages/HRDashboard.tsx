import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../api';

interface Employee {
  id: number;
  name: string;
  email: string;
  role: string;
  start_date: string;
  hourly_rate: number;
}

export const HRDashboard = () => {
  const { token } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [approvalModal, setApprovalModal] = useState<{ isOpen: boolean, userId: number | null, name: string }>({ isOpen: false, userId: null, name: '' });
  
  // Approval Form State
  const [approvalRole, setApprovalRole] = useState('Base Employee');
  const [approvalRate, setApprovalRate] = useState('');
  
  // Form state
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState('Base Employee');
  const [formRate, setFormRate] = useState('');
  const [formDate, setFormDate] = useState('');
  const [submitError, setSubmitError] = useState('');

  const fetchEmployees = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/hr/employees`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data: any = await res.json();
      if (res.ok) {
        setEmployees(data.employees || []);
      }
    } catch (err) {
      console.error("Failed to fetch employees", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPendingUsers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/pending-users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data: any = await res.json();
      if (res.ok) {
        setPendingUsers(data.users || []);
      }
    } catch (err) {
      console.error("Failed to fetch pending users", err);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchPendingUsers();
  }, [token]);

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    try {
      const res = await fetch(`${API_BASE_URL}/api/hr/employees`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          role: formRole,
          hourly_rate: Number(formRate),
          start_date: formDate
        })
      });
      
      const data: any = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create employee');
      
      setShowModal(false);
      fetchEmployees(); // Refresh list
    } catch (err: any) {
      setSubmitError(err.message);
    }
  };

  const handleApproveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalModal.userId) return;
    
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/approve-user`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: approvalModal.userId,
          role: approvalRole,
          hourlyRate: Number(approvalRate)
        })
      });
      
      if (!res.ok) throw new Error('Approval failed');
      
      setApprovalModal({ isOpen: false, userId: null, name: '' });
      fetchEmployees();
      fetchPendingUsers();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 relative">
      <header className="flex justify-between items-end mb-10">
        <div>
          <h2 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-400 mb-2 tracking-tight">HR Directory</h2>
          <p className="text-slate-400 font-medium text-lg">Manage personnel, roles, and access tiers.</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-bold shadow-lg shadow-indigo-500/20 hover:scale-105 transition-all text-sm flex items-center gap-2"
        >
          <span>+) Add Employee</span>
        </button>
      </header>

      {/* Pending Requests Section */}
      {pendingUsers.length > 0 && (
        <div className="p-8 rounded-3xl bg-amber-500/10 border border-amber-500/20 backdrop-blur-xl animate-in slide-in-from-top-4 duration-500">
          <h3 className="text-xl font-bold text-amber-400 mb-6 flex items-center gap-2">
            🔔 Pending Access Requests ({pendingUsers.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingUsers.map(u => (
              <div key={u.id} className="p-5 rounded-2xl bg-black/40 border border-white/5 flex flex-col justify-between group hover:border-amber-500/30 transition-all">
                <div className="mb-4">
                  <p className="font-bold text-white text-lg">{u.name}</p>
                  <p className="text-sm text-slate-400">{u.email}</p>
                  <p className="text-[10px] text-slate-500 mt-1 uppercase font-black tracking-widest">Requested {new Date(u.created_at).toLocaleDateString()}</p>
                </div>
                <button 
                  onClick={() => {
                    setApprovalModal({ isOpen: true, userId: u.id, name: u.name });
                    setApprovalRole('Base Employee');
                    setApprovalRate('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-black font-black text-sm hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-amber-500/10"
                >
                  Review & Approve
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Table Container */}
      <div className="p-8 rounded-3xl bg-slate-900/40 border border-white/5 backdrop-blur-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <h3 className="text-xl font-bold text-white mb-6 border-b border-white/5 pb-4 relative z-10">Active Roster</h3>
        
        {loading ? (
          <div className="text-indigo-400 animate-pulse text-sm relative z-10">Loading directory...</div>
        ) : (
          <div className="overflow-x-auto relative z-10">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-slate-400 text-sm border-b border-white/5">
                  <th className="pb-4 px-4 font-bold uppercase tracking-wider">Name</th>
                  <th className="pb-4 px-4 font-bold uppercase tracking-wider">Email</th>
                  <th className="pb-4 px-4 font-bold uppercase tracking-wider">Role</th>
                  <th className="pb-4 px-4 font-bold uppercase tracking-wider">Start Date</th>
                  <th className="pb-4 px-4 font-bold uppercase tracking-wider text-right">Hourly Rate</th>
                </tr>
              </thead>
              <tbody>
                {employees.map(emp => (
                  <tr key={emp.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                    <td className="py-5 px-4 text-slate-100 font-semibold flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-xs text-white shadow-lg">
                        {emp.name.charAt(0)}
                      </div>
                      {emp.name}
                    </td>
                    <td className="py-5 px-4 text-slate-300 text-sm">{emp.email}</td>
                    <td className="py-5 px-4">
                      <span className={`px-3 py-1 rounded-md text-xs font-bold border ${emp.role === 'Admin' ? 'bg-amber-500/20 text-amber-400 border-amber-500/20' : emp.role === 'HR' ? 'bg-purple-500/20 text-purple-400 border-purple-500/20' : 'bg-slate-500/20 text-slate-300 border-slate-500/20'}`}>
                        {emp.role}
                      </span>
                    </td>
                    <td className="py-5 px-4 text-slate-400 text-sm">{emp.start_date}</td>
                    <td className="py-5 px-4 text-emerald-400 font-bold text-right text-sm">${emp.hourly_rate?.toFixed(2) || '0.00'}/hr</td>
                  </tr>
                ))}
                {employees.length === 0 && (
                   <tr>
                     <td colSpan={5} className="py-8 text-center text-slate-500">No personnel found.</td>
                   </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Overlay Modal for Adding Employee */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-8 relative shadow-2xl animate-in zoom-in-95 duration-300">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white"
            >
              ✕
            </button>
            <h3 className="text-2xl font-bold text-white mb-6">Register Employee</h3>
            
            {submitError && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm">{submitError}</div>}
            
            <form onSubmit={handleAddEmployee} className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-300 mb-1">Full Name</label>
                <input required type="text" value={formName} onChange={e => setFormName(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500" placeholder="Jane Doe" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-300 mb-1">Email</label>
                <input required type="email" value={formEmail} onChange={e => setFormEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500" placeholder="jane@company.com" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-1">Role</label>
                  <select required value={formRole} onChange={e => setFormRole(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500">
                    <option value="Base Employee">Base Employee</option>
                    <option value="HR">HR</option>
                    <option value="Finance">Finance</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-1">Hourly Rate ($)</label>
                  <input required type="number" step="0.01" value={formRate} onChange={e => setFormRate(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500" placeholder="25.00" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-300 mb-1">Start Date</label>
                <input required type="date" value={formDate} onChange={e => setFormDate(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500" />
              </div>
              
              <div className="pt-4">
                <button type="submit" className="w-full py-3.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold transition-all shadow-lg shadow-indigo-500/20">
                  Create Account
                </button>
                <p className="text-xs text-center text-slate-500 mt-4">
                  Account will be initialized with the default secure password.
                </p>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Overlay Modal for Approving Application */}
      {approvalModal.isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-[2.5rem] p-10 relative shadow-2xl animate-in zoom-in-95 duration-300">
            <h3 className="text-2xl font-black text-white mb-2">Approve Application</h3>
            <p className="text-slate-400 mb-8 font-medium">Setting up permissions for <span className="text-amber-400">{approvalModal.name}</span></p>
            
            <form onSubmit={handleApproveUser} className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-slate-300 mb-2 ml-1">Assign Role</label>
                <select 
                  required 
                  value={approvalRole} 
                  onChange={e => setApprovalRole(e.target.value)} 
                  className="w-full px-5 py-4 rounded-2xl bg-black/40 border border-white/10 text-white focus:ring-2 focus:ring-amber-500/40 outline-none transition-all"
                >
                  <option value="Base Employee">Base Employee</option>
                  <option value="HR">HR</option>
                  <option value="Finance">Finance</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-300 mb-2 ml-1">Hourly Rate ($)</label>
                <input 
                  required 
                  type="number" 
                  step="0.01" 
                  value={approvalRate} 
                  onChange={e => setApprovalRate(e.target.value)} 
                  className="w-full px-5 py-4 rounded-2xl bg-black/40 border border-white/10 text-white focus:ring-2 focus:ring-amber-500/40 outline-none transition-all" 
                  placeholder="25.00" 
                />
              </div>
              
              <div className="flex gap-3 pt-4">
                <button 
                  type="button"
                  onClick={() => setApprovalModal({ isOpen: false, userId: null, name: '' })}
                  className="flex-1 py-4 rounded-2xl bg-white/5 text-white font-bold hover:bg-white/10 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-2 px-8 py-4 rounded-2xl bg-amber-500 text-black font-black shadow-lg shadow-amber-500/20 hover:scale-[1.02] active:scale-95 transition-all"
                >
                  Grant Access
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
