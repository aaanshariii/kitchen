import React, { useState } from 'react';
import {
  ChefHat,
  ClipboardList,
  LogIn,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { StaffProfile, UserRole } from '../types/kitchen';
import { CHEF_AVATAR_URL } from '../data/seedData';

interface LoginScreenProps {
  onGoogleLogin: () => Promise<void>;
  onDemoLogin: (profile: StaffProfile) => void;
  authLoading: boolean;
  authError: string | null;
}

const ROLE_CARDS: { role: UserRole; label: string; name: string; desc: string; icon: React.ReactNode; color: string }[] = [
  {
    role: 'head_chef',
    label: 'Head Chef',
    name: 'Chef Rina W.',
    desc: 'Lihat & atur semua menu, stok, order, prep list',
    icon: <ChefHat className="w-7 h-7" />,
    color: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  },
  {
    role: 'cook',
    label: 'Cook / Commis',
    name: 'Budi Santoso',
    desc: 'Fokus masak order (KDS), cek resep & tugas saya',
    icon: <UtensilsCrossed className="w-7 h-7" />,
    color: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  },
  {
    role: 'helper',
    label: 'Helper / Steward',
    name: 'Agus Pratama',
    desc: 'Absen shift, ceklist prep list & catat buangan',
    icon: <ClipboardList className="w-7 h-7" />,
    color: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100',
  },
  {
    role: 'owner',
    label: 'Owner / Manager',
    name: 'Hendra Wijaya',
    desc: 'Pantau laporan penjualan, pengeluaran & waste',
    icon: <TrendingUp className="w-7 h-7" />,
    color: 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100',
  },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onGoogleLogin,
  onDemoLogin,
  authLoading,
  authError,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('head_chef');
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [formError, setFormError] = useState('');

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setFormError('Silakan isi email dan kata sandi terlebih dahulu.');
      return;
    }
    setFormError('');
    const matched = ROLE_CARDS.find((r) => r.role === selectedRole) || ROLE_CARDS[0];
    onDemoLogin({
      uid: `demo-${selectedRole}`,
      name: email.split('@')[0] || matched.name,
      email: email.trim(),
      role: selectedRole,
      avatarUrl: selectedRole === 'head_chef' ? CHEF_AVATAR_URL : undefined,
      authMode: 'demo',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <div className="lg:w-[46%] bg-emerald-800 text-white p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
              <ChefHat className="w-7 h-7 text-white" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight">Kitchen Helper</span>
          </div>
          <h1 className="mt-10 text-3xl lg:text-5xl font-extrabold leading-tight [text-wrap:balance]">
            Operasional dapur lebih cepat, rapi, dan tanpa ribet.
          </h1>
          <p className="mt-5 text-lg text-emerald-50/90 max-w-lg leading-relaxed">
            Bisa dibuka langsung di HP untuk absen, tablet dinding dapur untuk antrean pesanan real-time, dan laptop kasir untuk laporan harian.
          </p>
        </div>

        <div className="mt-10 pt-8 border-t border-white/20 grid grid-cols-1 sm:grid-cols-2 gap-4 text-emerald-50">
          <div className="flex items-start gap-3">
            <UserCheck className="w-6 h-6 shrink-0 mt-0.5 text-emerald-200" />
            <div>
              <p className="font-bold text-base">Tombol Besar & Jelas</p>
              <p className="text-sm text-emerald-100/80">Mudah dipakai saat dapur ramai</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 shrink-0 mt-0.5 text-emerald-200" />
            <div>
              <p className="font-bold text-base">Otomatis Tersimpan</p>
              <p className="text-sm text-emerald-100/80">Tetap jalan walau internet mati</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Masuk ke Dapur</h2>
          <p className="mt-1 text-base text-slate-600">
            Pilih masuk lewat Google untuk sinkron cloud, atau langsung pilih peran di bawah.
          </p>

          {(authError || formError) && (
            <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 p-4 text-base text-red-800 font-medium">
              {authError || formError}
            </div>
          )}

          <button
            type="button"
            onClick={onGoogleLogin}
            disabled={authLoading}
            className="mt-6 w-full min-h-[54px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base flex items-center justify-center gap-3 transition disabled:opacity-60"
          >
            <LogIn className="w-5 h-5" />
            <span>{authLoading ? 'Menghubungkan...' : 'Masuk dengan Google (Sinkron Cloud)'}</span>
          </button>

          <div className="my-6 flex items-center gap-3 text-sm text-slate-500">
            <div className="h-px flex-1 bg-slate-200" />
            <span>atau langsung coba peran staff</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ROLE_CARDS.map((card) => (
              <button
                key={card.role}
                type="button"
                onClick={() =>
                  onDemoLogin({
                    uid: `demo-${card.role}`,
                    name: card.name,
                    email: `${card.role}@dapurnusantara.id`,
                    role: card.role,
                    avatarUrl: card.role === 'head_chef' ? CHEF_AVATAR_URL : undefined,
                    authMode: 'demo',
                  })
                }
                className={`text-left rounded-2xl border p-4 transition min-h-[84px] flex items-start gap-3 ${card.color}`}
              >
                <div className="shrink-0 mt-0.5">{card.icon}</div>
                <div>
                  <p className="font-bold text-base leading-snug">{card.label}</p>
                  <p className="text-sm opacity-85 mt-0.5 leading-snug">{card.desc}</p>
                </div>
              </button>
            ))}
          </div>

          <form onSubmit={handleEmailSubmit} className="mt-6 pt-6 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-bold text-slate-900">Masuk dengan Email & Sandi</p>
              <button
                type="button"
                onClick={() => {
                  setShowForgot(true);
                  setForgotSent(false);
                }}
                className="text-sm font-semibold text-emerald-700 hover:underline whitespace-nowrap"
              >
                Lupa Password?
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1">
                  Email Staff
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="budi@dapurnusantara.id"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label htmlFor="login-pass" className="block text-sm font-semibold text-slate-700 mb-1">
                  Kata Sandi
                </label>
                <input
                  id="login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                aria-label="Pilih Peran"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                className="min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="head_chef">Peran: Head Chef</option>
                <option value="cook">Peran: Cook / Commis</option>
                <option value="helper">Peran: Helper / Steward</option>
                <option value="owner">Peran: Owner / Manager</option>
              </select>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-base transition"
              >
                Masuk Sekarang
              </button>
            </div>
          </form>
        </div>
      </div>

      {showForgot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xl font-bold text-slate-900">Lupa Password</h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowForgot(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {forgotSent ? (
              <div className="mt-4 space-y-4">
                <p className="text-base text-emerald-800 bg-emerald-50 border border-emerald-200 p-4 rounded-2xl">
                  Permintaan reset sudah dicatat untuk <strong>{forgotEmail}</strong>. Minta Head Chef atau Owner untuk mengirim ulang akses jika diperlukan.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgot(false)}
                  className="w-full min-h-[48px] rounded-xl bg-slate-900 text-white font-bold"
                >
                  Kembali ke Login
                </button>
              </div>
            ) : (
              <form
                className="mt-4 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (forgotEmail.trim()) setForgotSent(true);
                }}
              >
                <p className="text-base text-slate-600">
                  Masukkan email Anda untuk mengirim panduan reset kata sandi ke Head Chef / akun Anda.
                </p>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="nama@dapurnusantara.id"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                >
                  Kirim Permintaan Reset
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
