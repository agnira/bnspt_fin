import { useState } from 'react';
import { isPasswordSet, setPassword, verifyPassword } from '../utils/password';

interface Props {
  onAuthenticated: () => void;
}

export default function AuthScreen({ onAuthenticated }: Props) {
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const firstTime = !isPasswordSet();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!pw) { setError('Password is required'); return; }
    setLoading(true);
    if (firstTime) {
      if (pw.length < 4) { setError('At least 4 characters'); setLoading(false); return; }
      await setPassword(pw);
      onAuthenticated();
    } else {
      const ok = await verifyPassword(pw);
      if (ok) onAuthenticated();
      else setError('Wrong password');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8 w-full max-w-sm">
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Studio Finance</h1>
          <p className="text-sm text-slate-400 dark:text-slate-400 mt-1">
            {firstTime ? 'Create a password to secure your data' : 'Enter your password'}
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            value={pw}
            onChange={e => setPw(e.target.value)}
            placeholder="Password"
            autoFocus
            className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          {error && <p className="text-xs text-rose-500">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-medium text-sm hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            {loading ? '...' : firstTime ? 'Set Password' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
