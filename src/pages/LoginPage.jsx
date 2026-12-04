import React, { useState } from 'react';
import { Cpu, Lock, User, LogIn, ShieldCheck, Phone, KeyRound, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { login, adminForgotLogin, settings } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'admin-forgot'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminForgot = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminForgotLogin(adminPhone);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (u, p) => {
    setMode('login');
    setUsername(u);
    setPassword(p);
    setError('');
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-neutral-950 via-red-950 to-red-900 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl border border-red-200/70">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-600 text-white shadow-lg shadow-red-600/30">
            <Cpu className="h-7 w-7" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
            {settings?.shop_name || 'SAHAN DISPLAY AND ALL ACCIESORS'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ku soo dhawoow nidaamka iibka &amp; maamulka dukaanka
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Magaca Isticmaalaha (Username)
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Geli magaca isticmaalaha"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-700">
                  Furaha Sirta (Password)
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('admin-forgot')}
                  className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline transition"
                >
                  Ma ilowday furaha? (Admin)
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Geli furaha sirta"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700 shadow-md shadow-red-600/25 transition disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{submitting ? 'Waa la soo gelayaa...' : 'Gal Nidaamka'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleAdminForgot} className="space-y-5">
            <div className="rounded-2xl border border-red-200 bg-red-50/80 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-red-800 mb-1">
                <KeyRound className="h-4 w-4 text-red-600" />
                <span>Soo Celinta Galitaanka Maamulaha (Kaliya Admin)</span>
              </div>
              <p className="text-xs text-red-700 leading-relaxed">
                Geli lambarka taleefanka aad ku diiwaangashan tahay si nidaamka toos loogu furo akoonkaaga Maamulaha.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Lambarka Taleefanka Maamulaha
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  required
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="Tusaale: 0615112233"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700 shadow-md shadow-red-600/25 transition disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>{submitting ? 'Waa la hubinayaa...' : 'Xaqiiji & Fur Nidaamka'}</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Ku noqo Soo Galidda Caadiga ah</span>
            </button>
          </form>
        )}

        <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-2.5">
            <ShieldCheck className="h-4 w-4 text-red-600" />
            <span>Akoonnada Tijaabada (Guji si aad u buuxiso):</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => quickFill('admin', 'admin123')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-red-400 transition"
            >
              <p className="text-xs font-bold text-slate-800">Maamule (Admin)</p>
              <p className="text-[11px] text-slate-500">admin / admin123</p>
            </button>
            <button
              type="button"
              onClick={() => quickFill('iibiye', '123456')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-red-400 transition"
            >
              <p className="text-xs font-bold text-slate-800">Iibiye (Seller)</p>
              <p className="text-[11px] text-slate-500">iibiye / 123456</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
