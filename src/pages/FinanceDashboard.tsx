import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../api';

interface Expense {
  id: number;
  user_id: number;
  employee_name: string;
  amount: number;
  category: string;
  receipt_url: string;
  status: string;
  created_at: string;
}

interface LedgerEntry {
  id: number;
  type: string;
  amount: number;
  description: string;
  created_at: string;
}

export const FinanceDashboard = () => {
  const { token } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [stats, setStats] = useState({ ar: 0, ap: 0 });
  const [loading, setLoading] = useState(true);

  const fetchExpenses = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/expenses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data: any = await res.json();
      if (res.ok) {
        setExpenses(data.expenses || []);
      }
    } catch (err) {
      console.error('Failed to fetch expenses', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLedger = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/ledger`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data: any = await res.json();
      if (res.ok) {
        setLedger(data.ledger || []);
      }
    } catch (err) {
      console.error('Failed to fetch ledger', err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/ledger/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data: any = await res.json();
      if (res.ok) {
        setStats({ ar: data.ar, ap: data.ap });
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchExpenses();
    fetchLedger();
    fetchStats();
  }, [token]);

  const updateExpenseStatus = async (id: number, status: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/expenses/${id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) fetchExpenses();
    } catch (err) {
      console.error(err);
    }
  };

  const pendingExpenses = expenses.filter(e => e.status === 'Pending' || e.status === 'Approved');

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      <header className="mb-10">
        <h2 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-indigo-400 mb-2 tracking-tight">Finance Ledger</h2>
        <p className="text-slate-400 font-medium text-lg">Real-time overview of AP and AR pipeline.</p>
      </header>

      {/* Top Value Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Accounts Receivable Panel */}
        <div className="p-8 rounded-3xl bg-slate-900/40 border border-emerald-500/20 backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/40 transition-colors">
          <div className="absolute -top-10 -right-10 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700 pointer-events-none" />
          
          <div className="flex justify-between items-start mb-4 relative z-10">
            <h3 className="text-emerald-400 font-bold tracking-wide">Accounts Receivable (AR)</h3>
            <span className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400">📈</span>
          </div>
          
          <div className="text-6xl font-black text-white tracking-tight mb-6 relative z-10">
            ${stats.ar.toLocaleString()}<span className="text-2xl text-emerald-500/40 font-bold">.00</span>
          </div>
          
          <div className="flex items-center text-sm font-bold text-emerald-400 bg-emerald-500/10 inline-flex px-4 py-1.5 rounded-full relative z-10 border border-emerald-500/20 shadow-lg shadow-emerald-500/5">
            ↑ 12% vs last month
          </div>
        </div>

        {/* Accounts Payable Panel */}
        <div className="p-8 rounded-3xl bg-slate-900/40 border border-rose-500/20 backdrop-blur-xl relative overflow-hidden group hover:border-rose-500/40 transition-colors">
          <div className="absolute -top-10 -right-10 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700 pointer-events-none" />
          
          <div className="flex justify-between items-start mb-4 relative z-10">
            <h3 className="text-rose-400 font-bold tracking-wide">Accounts Payable (AP)</h3>
            <span className="p-2 bg-rose-500/10 rounded-xl text-rose-400">📉</span>
          </div>
          
          <div className="text-6xl font-black text-white tracking-tight mb-6 relative z-10">
            ${stats.ap.toLocaleString()}<span className="text-2xl text-rose-500/40 font-bold">.00</span>
          </div>
          
          <div className="flex items-center text-sm font-bold text-rose-400 bg-rose-500/10 inline-flex px-4 py-1.5 rounded-full relative z-10 border border-rose-500/20 shadow-lg shadow-rose-500/5">
            ↓ 4% vs last month
          </div>
        </div>
      </div>

      {/* Pending Payables Queue */}
      <div className="mt-8 p-8 rounded-3xl bg-slate-900/40 border border-amber-500/20 backdrop-blur-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2 relative z-10">
          ⚠️ Action Required: Pending Payables
        </h3>
        
        <div className="space-y-4 relative z-10">
          {loading ? (
            <div className="text-amber-400/50 animate-pulse text-sm">Loading AP Queue...</div>
          ) : pendingExpenses.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-white/10 rounded-xl text-slate-500 font-medium">All queued expenses have been cleared! 🎉</div>
          ) : (
            pendingExpenses.map(expense => (
              <div key={expense.id} className="flex flex-col md:flex-row items-center justify-between p-5 rounded-2xl bg-black/40 border border-white/5 hover:border-amber-500/20 transition-all">
                <div className="flex items-center gap-4 mb-4 md:mb-0 w-full md:w-auto">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center font-bold text-white shadow-lg shadow-amber-500/20">
                    {expense.employee_name?.charAt(0) || 'U'}
                  </div>
                  <div>
                    <p className="font-bold text-white">{expense.employee_name}</p>
                    <p className="text-sm text-slate-400 flex gap-2">
                       <span>{expense.category}</span> • 
                       {expense.receipt_url ? (
                         <a 
                          href={`${API_BASE_URL}/api/expenses/receipt/${expense.receipt_url.split('/').pop()}`} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2"
                         >
                           View Receipt
                         </a>
                       ) : (
                         <span className="text-slate-600 italic">No receipt</span>
                       )}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                  <div className="text-left md:text-right">
                    <p className="text-xl font-black text-amber-400">${expense.amount.toFixed(2)}</p>
                    <p className="text-xs text-amber-500/70 font-bold uppercase tracking-wider">{expense.status}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {expense.status === 'Pending' && (
                      <button onClick={() => updateExpenseStatus(expense.id, 'Approved')} className="px-4 py-2 rounded-lg bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 transition-colors text-sm font-bold border border-indigo-500/20">
                        Approve
                      </button>
                    )}
                    <button onClick={() => updateExpenseStatus(expense.id, 'Paid')} className="px-4 py-2 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-all text-sm font-bold shadow-lg shadow-emerald-500/20 hover:scale-105 active:scale-95">
                      Pay Now
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Ledger Feed Table */}
      <div className="mt-8 p-8 rounded-3xl bg-slate-900/40 border border-white/5 backdrop-blur-xl">
        <h3 className="text-xl font-bold text-white mb-8 border-b border-white/5 pb-4">Recent Ledger Activity</h3>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-slate-400 text-sm border-b border-white/5">
                <th className="pb-4 px-4 font-bold uppercase tracking-wider">Date</th>
                <th className="pb-4 px-4 font-bold uppercase tracking-wider">Description</th>
                <th className="pb-4 px-4 font-bold uppercase tracking-wider">Trx Type</th>
                <th className="pb-4 px-4 font-bold uppercase tracking-wider text-right">Net Amount</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((entry) => (
                <tr key={entry.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                  <td className="py-5 px-4 text-slate-300 font-medium">
                    {new Date(entry.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-5 px-4 text-slate-100 font-semibold flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs ${entry.type === 'AR' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-rose-500/20 text-rose-400'}`}>
                      {entry.type === 'AR' ? 'I' : 'E'}
                    </div>
                    {entry.description}
                  </td>
                  <td className="py-5 px-4">
                    <span className={`px-3 py-1 rounded-md text-xs font-bold border ${entry.type === 'AR' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/20 text-rose-400 border-rose-500/20'}`}>
                      {entry.type}
                    </span>
                  </td>
                  <td className={`py-5 px-4 text-right font-extrabold text-lg ${entry.type === 'AR' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {entry.type === 'AR' ? '+' : '-'}${entry.amount.toFixed(2)}
                  </td>
                </tr>
              ))}
              {ledger.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">No ledger activity recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
