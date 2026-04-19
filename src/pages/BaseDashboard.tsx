import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../api';

export const BaseDashboard = () => {
  const { user, token } = useAuth();
  const [timesheets, setTimesheets] = useState<any[]>([]);
  const [clocking, setClocking] = useState(false);
  const [clockStatus, setClockStatus] = useState<{msg: string, isError: boolean} | null>(null);

  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('travel');
  const [expenseReceipt, setExpenseReceipt] = useState<File | null>(null);
  const [submittingExpense, setSubmittingExpense] = useState(false);
  const [expenseStatus, setExpenseStatus] = useState<{msg: string, isError: boolean} | null>(null);

  const fetchTimesheets = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/attendance`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data: any = await res.json();
      if (res.ok) setTimesheets(data.timesheets || []);
    } catch (err) {
      console.error(err);
    }
  };

  React.useEffect(() => {
    fetchTimesheets();
  }, [token]);

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingExpense(true);
    setExpenseStatus(null);
    try {
      const formData = new FormData();
      formData.append('amount', expenseAmount);
      formData.append('category', expenseCategory);
      if (expenseReceipt) {
        formData.append('receipt', expenseReceipt);
      }

      const res = await fetch(`${API_BASE_URL}/api/expenses`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      const data: any = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit expense');

      setExpenseStatus({ msg: 'Expense safely dispatched to Finance for review! 🚀', isError: false });
      setExpenseAmount('');
      setExpenseCategory('travel');
      setExpenseReceipt(null);
    } catch (err: any) {
      setExpenseStatus({ msg: err.message, isError: true });
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handleClockIn = () => {
    setClocking(true);
    setClockStatus(null);
    
    if (!navigator.geolocation) {
      setClockStatus({ msg: 'Geolocation requires a secure connection or browser support.', isError: true });
      setClocking(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/attendance/clock-in`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            task_description: 'Daily shift start'
          })
        });
        
        const data: any = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Failed to clock in');
        
        setClockStatus({ msg: `Successfully clocked in! Distance to office: ${data.distance_meters}m 🎯`, isError: false });
        fetchTimesheets();
      } catch (err: any) {
        setClockStatus({ msg: err.message, isError: true });
      } finally {
        setClocking(false);
      }
    }, (err) => {
      setClockStatus({ msg: 'Failed to access location. Please allow location access.', isError: true });
      setClocking(false);
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* Header Panel */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 p-8 rounded-3xl bg-slate-900/40 border border-white/5 backdrop-blur-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="z-10">
          <h2 className="text-3xl font-extrabold text-white mb-2 tracking-tight">Welcome, {user?.name}</h2>
          <p className="text-slate-400 font-medium">Here's your personal timeline and active tasks.</p>
        </div>
        
        <button
          onClick={handleClockIn}
          disabled={clocking}
          className="z-10 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100 flex items-center gap-2"
        >
          {clocking ? 'Verifying Coordinates...' : '📌 Clock In / Out'}
        </button>
      </header>

      {/* Dynamic Alert */}
      {clockStatus && (
        <div className={`p-4 rounded-xl border backdrop-blur-sm text-sm font-medium shadow-lg animate-in slide-in-from-top-2 ${clockStatus.isError ? 'bg-red-500/10 border-red-500/20 text-red-200 shadow-red-500/5' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300 shadow-emerald-500/5'}`}>
          {clockStatus.msg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        
        {/* Timesheets List Area */}
        <div className="xl:col-span-2 p-8 rounded-3xl bg-slate-900/40 border border-white/5 backdrop-blur-xl">
          <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            ⏱️ Recent Timesheets
          </h3>
          <div className="space-y-3">
            {timesheets.length === 0 ? (
              <div className="p-10 text-center border border-dashed border-white/10 rounded-2xl text-slate-500 font-medium">
                No recent activity recorded. Use the 📌 Clock In button to start your shift.
              </div>
            ) : (
              timesheets.map((ts) => (
                <div key={ts.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-5 rounded-2xl bg-black/20 border border-white/5 hover:bg-white/5 transition-all group">
                  <div className="mb-2 sm:mb-0">
                    <p className="font-semibold text-slate-200">{new Date(ts.date).toLocaleDateString()}</p>
                    <p className="text-sm text-slate-400 mt-1">{ts.task_description}</p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:gap-1">
                    <span className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {ts.hours_worked.toFixed(1)} Hrs
                    </span>
                    <span className={`text-xs font-semibold flex items-center gap-1 ${ts.status === 'Approved' ? 'text-emerald-400' : ts.status === 'Rejected' ? 'text-rose-400' : 'text-amber-400'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${ts.status === 'Approved' ? 'bg-emerald-400' : ts.status === 'Rejected' ? 'bg-rose-400' : 'bg-amber-400'}`}></span> {ts.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Submit Expense Form Area */}
        <div className="p-8 rounded-3xl bg-slate-900/40 border border-white/5 backdrop-blur-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2 relative z-10">
            🧾 Submit Expense
          </h3>
          
          <form onSubmit={handleSubmitExpense} className="space-y-5 relative z-10">
            {expenseStatus && (
              <div className={`p-3 rounded-xl border text-sm font-medium animate-in fade-in ${expenseStatus.isError ? 'bg-red-500/10 border-red-500/20 text-red-200' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'}`}>
                {expenseStatus.msg}
              </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">Amount ($)</label>
              <input required type="number" step="0.01" value={expenseAmount} onChange={e => setExpenseAmount(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-colors" placeholder="0.00" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">Category</label>
              <select value={expenseCategory} onChange={e => setExpenseCategory(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-white focus:ring-1 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-colors appearance-none">
                <option value="travel">✈️ Travel</option>
                <option value="equipment">💻 Equipment</option>
                <option value="meals">🍔 Meals</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">Receipt</label>
              <input type="file" onChange={e => setExpenseReceipt(e.target.files?.[0] || null)} className="w-full text-sm text-slate-400 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-indigo-500/10 file:text-indigo-400 hover:file:bg-indigo-500/20 transition-all border border-white/5 rounded-xl bg-black/20" />
            </div>
            <button type="submit" disabled={submittingExpense} className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold transition-all mt-6 shadow-lg hover:shadow-xl disabled:opacity-50">
              {submittingExpense ? 'Uploading...' : 'Submit Request'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
