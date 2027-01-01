import React, { useEffect, useState } from 'react';
import {
  ChefHat,
  ClipboardList,
  Lock,
  LogIn,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { BrandingConfig, RolePinMap, StaffProfile, UserRole } from '../types/kitchen';
import { CHEF_AVATAR_URL, DEFAULT_BRANDING } from '../data/seedData';
import { PinGateModal } from './PinGateModal';

interface LoginScreenProps {
  rolePins: RolePinMap;
  branding?: BrandingConfig;
  onGoogleLogin: () => Promise<void>;
  onCancelGoogleLogin: () => void;
  onDismissAuthError: () => void;
  onDemoLogin: (profile: StaffProfile) => void;
  authLoading: boolean;
  authError: string | null;
}

const ROLE_CARDS: {
  role: UserRole;
  label: string;
  name: string;
  desc: string;
  icon: React.ReactNode;
  color: string;
}[] = [
  {
    role: 'head_chef',
    label: 'Head Chef',
    name: 'Chef Rina W.',
    desc: 'Pegang kendali menu, stok, order & prep',
    icon: <ChefHat className="w-6 h-6" />,
    color:
      'bg-gradient-to-br from-[#ddf8ee] to-[#c9f2e4] text-[#0b4a37] border-[#b3e8d6] hover:from-[#cff3e6] hover:to-[#bcebd9] dark:from-[#0e352b] dark:to-[#114236] dark:text-[#b7f4df] dark:border-[#1e5c4c]',
  },
  {
    role: 'cook',
    label: 'Cook / Commis',
    name: 'Budi Santoso',
    desc: 'Fokus eksekusi order (KDS) & cek resep',
    icon: <UtensilsCrossed className="w-6 h-6" />,
    color:
      'bg-gradient-to-br from-[#ffe8dc] to-[#ffd9c7] text-[#63250b] border-[#f9c9b1] hover:from-[#ffdfd0] hover:to-[#ffceb6] dark:from-[#3d2116] dark:to-[#4a291a] dark:text-[#ffd7c2] dark:border-[#693a24]',
  },
  {
    role: 'helper',
    label: 'Helper / Steward',
    name: 'Agus Pratama',
    desc: 'Sat-set reservasi, ceklis prep & catat waste',
    icon: <ClipboardList className="w-6 h-6" />,
    color:
      'bg-gradient-to-br from-[#def0ff] to-[#cce5ff] text-[#0f3766] border-[#b6d8fb] hover:from-[#d1e9ff] hover:to-[#bddcff] dark:from-[#162b47] dark:to-[#1b3557] dark:text-[#c7e3ff] dark:border-[#294c78]',
  },
  {
    role: 'owner',
    label: 'Admin / Owner / Manager',
    name: 'Hendra Wijaya',
    desc: 'Pantau cuan, pengeluaran & performa tim',
    icon: <TrendingUp className="w-6 h-6" />,
    color:
      'bg-gradient-to-br from-[#eee4ff] to-[#e1d1ff] text-[#3d1c75] border-[#d3bdfd] hover:from-[#e6d8ff] hover:to-[#d7c2ff] dark:from-[#2b1d4a] dark:to-[#35235c] dark:text-[#dfd0ff] dark:border-[#4b347d]',
  },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({
  rolePins,
  branding = DEFAULT_BRANDING,
  onGoogleLogin,
  onCancelGoogleLogin,
  onDismissAuthError,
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
  const [pendingProfile, setPendingProfile] = useState<StaffProfile | null>(null);

  useEffect(() => {
    if (!showForgot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowForgot(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForgot]);

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setFormError('Isi dulu email sama password-nya ya bestie.');
      return;
    }
    if (password.trim().length < 6) {
      setFormError('Password minimal 6 karakter biar aman.');
      return;
    }
    setFormError('');
    onDismissAuthError();
    const matched = ROLE_CARDS.find((r) => r.role === selectedRole) || ROLE_CARDS[0];
    setPendingProfile({
      uid: `demo-${selectedRole}`,
      name: email.split('@')[0] || matched.name,
      email: email.trim(),
      role: selectedRole,
      avatarUrl: selectedRole === 'head_chef' ? CHEF_AVATAR_URL : undefined,
      authMode: 'demo',
    });
  };

  const activeError = authError || formError;
  const pendingRoleCard = ROLE_CARDS.find((r) => r.role === pendingProfile?.role);

  return (
    <div className="min-h-screen y2k-canvas flex flex-col lg:flex-row">
      {/* Soft Pastel Y2K Hero Panel */}
      <div className="lg:w-[46%] bg-gradient-to-br from-[#ede4ff] via-[#e2eeff] to-[#dcf8ee] dark:from-[#1f1538] dark:via-[#191d3b] dark:to-[#102c2c] text-[#22163b] dark:text-[#f5f2ff] p-8 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#e4dcf5] dark:border-[#2b2246]">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-gradient-to-br from-[#5b2eff] to-[#8b5cf6] text-white flex items-center justify-center shadow-md shadow-[#7c3aed]/25 shrink-0">
              {branding.logoDataUrl ? (
                <img
                  src={branding.logoDataUrl}
                  alt={branding.appName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ChefHat className="w-7 h-7" />
              )}
            </div>
            <span className="font-display text-2xl font-extrabold tracking-tight">
              {branding.appName}
            </span>
          </div>

          <h1 className="mt-10 text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.1] tracking-tight [text-wrap:balance]">
            {branding.slogan}
          </h1>
          <p className="mt-5 text-base sm:text-lg text-[#4c3e6b] dark:text-[#c9bfe2] max-w-lg leading-relaxed">
            Katalog menu &amp; kasir POS, kunci PIN per peran, edit bebas buat Owner &amp; Head Chef, WA multi-kontak auto-format, sampai kalkulator HPP resep.
          </p>
        </div>

        <div className="mt-10 pt-8 border-t border-[#d8cef0] dark:border-[#342954] grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/10 flex items-center justify-center shrink-0 text-[#5b2eff] dark:text-[#c4b5fd]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-base">PIN Tiap Peran</p>
              <p className="text-sm text-[#584b78] dark:text-[#b9afd4]">
                Anti salah masuk jadi Owner / Chef
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/10 flex items-center justify-center shrink-0 text-[#0b6b50] dark:text-[#6ee7b7]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-base">Auto Kesimpen</p>
              <p className="text-sm text-[#584b78] dark:text-[#b9afd4]">
                Tetap jalan walau sinyal ngambek
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 sm:col-span-2">
            <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/10 flex items-center justify-center shrink-0 text-[#0b6b50] dark:text-[#6ee7b7]">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-base">Tombol Gede & Aesthetic</p>
              <p className="text-sm text-[#584b78] dark:text-[#b9afd4]">
                Anti salah tap pas jam rush hour, terang & gelap
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Login Form Side */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-xl y2k-card rounded-3xl p-6 sm:p-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Yuk, Masuk Dapur!
          </h2>
          <p className="mt-1.5 text-base text-[#5e527a] dark:text-[#b9afd4]">
            Login pakai Google atau pilih peran tim (wajib masukkan PIN 4–6 angka).
          </p>

          {activeError && (
            <div
              role="alert"
              className="mt-4 rounded-2xl bg-[#ffe2ea] dark:bg-rose-950/55 border border-[#f8b9cb] dark:border-rose-800/70 p-4 text-sm sm:text-base text-[#7a1230] dark:text-rose-100 font-medium flex items-start justify-between gap-3"
            >
              <span>{activeError}</span>
              <button
                type="button"
                aria-label="Tutup pesan"
                onClick={() => {
                  setFormError('');
                  onDismissAuthError();
                }}
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={authLoading}
              className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold text-base flex items-center justify-center gap-2.5 transition disabled:opacity-60 shadow-md shadow-[#7c3aed]/20"
            >
              <LogIn className="w-5 h-5 shrink-0" />
              <span>{authLoading ? 'Lagi nyambungin ke Google...' : 'Masuk pakai Google'}</span>
            </button>

            {authLoading && (
              <button
                type="button"
                onClick={onCancelGoogleLogin}
                className="w-full min-h-[48px] rounded-2xl border border-[#ded5f3] dark:border-[#342a54] bg-white dark:bg-[#221b38] hover:bg-[#f3eeff] dark:hover:bg-[#2c2348] text-[#2a1f45] dark:text-[#efeaff] font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition"
              >
                <X className="w-4 h-4" />
                <span>Batal / Balik ke Pilihan Login</span>
              </button>
            )}
          </div>

          <div className="my-6 flex items-center gap-3 text-sm text-[#6b5f87] dark:text-[#9f93be]">
            <div className="h-px flex-1 bg-[#eae5f5] dark:bg-[#2e254a]" />
            <span className="whitespace-nowrap">pilih peran (pakai PIN)</span>
            <div className="h-px flex-1 bg-[#eae5f5] dark:bg-[#2e254a]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ROLE_CARDS.map((card) => (
              <button
                key={card.role}
                type="button"
                onClick={() => {
                  setFormError('');
                  onDismissAuthError();
                  setPendingProfile({
                    uid: `demo-${card.role}`,
                    name: card.name,
                    email: `${card.role}@dapurnusantara.id`,
                    role: card.role,
                    avatarUrl: card.role === 'head_chef' ? CHEF_AVATAR_URL : undefined,
                    authMode: 'demo',
                  });
                }}
                className={`text-left rounded-2xl border p-4 transition active:scale-[0.99] min-h-[84px] flex items-start gap-3 ${card.color}`}
              >
                <div className="w-10 h-10 rounded-xl bg-white/65 dark:bg-black/20 flex items-center justify-center shrink-0 mt-0.5">
                  {card.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="font-extrabold text-base leading-snug">{card.label}</p>
                    <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                  </div>
                  <p className="text-sm opacity-90 mt-0.5 leading-snug">{card.desc}</p>
                </div>
              </button>
            ))}
          </div>

          <form
            onSubmit={handleEmailSubmit}
            className="mt-6 pt-6 border-t border-[#eae5f5] dark:border-[#2e254a] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                Masuk pakai Email & PIN Peran
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowForgot(true);
                  setForgotSent(false);
                  setForgotEmail(email);
                }}
                className="text-sm font-bold text-[#5b2eff] dark:text-[#c4b5fd] hover:underline whitespace-nowrap"
              >
                Lupa Password?
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-semibold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Email Tim
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="budi@dapurnusantara.id"
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] placeholder:text-[#8c80a8] px-3.5 text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="login-pass"
                  className="block text-sm font-semibold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Password
                </label>
                <input
                  id="login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] placeholder:text-[#8c80a8] px-3.5 text-base"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                aria-label="Pilih Peran"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                className="min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] px-3.5 text-base bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff]"
              >
                <option value="head_chef">Peran: Head Chef</option>
                <option value="cook">Peran: Cook / Commis</option>
                <option value="helper">Peran: Helper / Steward</option>
                <option value="owner">Peran: Admin / Owner / Manager</option>
              </select>
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-2xl bg-[#1f1735] dark:bg-[#f1ecff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-base transition"
              >
                Lanjut Verifikasi PIN
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* PIN Gate Modal */}
      {pendingProfile && pendingRoleCard && (
        <PinGateModal
          open={Boolean(pendingProfile)}
          targetRole={pendingProfile.role}
          targetLabel={pendingRoleCard.label}
          pinRecord={rolePins[pendingProfile.role]}
          title={`PIN Masuk ${pendingRoleCard.label}`}
          subtitle={`Masukkan PIN 4–6 angka untuk akses sebagai ${pendingProfile.name}`}
          onSuccess={() => {
            const prof = pendingProfile;
            setPendingProfile(null);
            onDemoLogin(prof);
          }}
          onCancel={() => setPendingProfile(null)}
        />
      )}

      {showForgot && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForgot(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d24]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#181329] rounded-3xl border border-[#eae5f5] dark:border-[#2b2246] p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Lupa Password / PIN?
              </h3>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowForgot(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2b2246] text-[#4c3e6b] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {forgotSent ? (
              <div className="mt-4 space-y-4">
                <p className="text-base text-[#0b4a37] dark:text-emerald-100 bg-[#ddf8ee] dark:bg-emerald-950/60 border border-[#b3e8d6] dark:border-emerald-800 p-4 rounded-2xl">
                  Sip! Request reset buat <strong>{forgotEmail}</strong> udah dicatat. Minta Owner atau Head Chef buat reset PIN di menu Pengaturan ya.
                </p>
                <button
                  type="button"
                  onClick={() => setShowForgot(false)}
                  className="w-full min-h-[48px] rounded-2xl bg-[#1f1735] dark:bg-[#f1ecff] text-white dark:text-[#1f1735] font-bold"
                >
                  Balik ke Login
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
                <p className="text-base text-[#5e527a] dark:text-[#b9afd4]">
                  Drop email kamu di bawah biar tim Head Chef / Owner bisa bantu reset password atau PIN kamu.
                </p>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="nama@dapurnusantara.id"
                  className="w-full min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowForgot(false)}
                    className="flex-1 min-h-[48px] rounded-2xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#3b3054] dark:text-[#d5cdee]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold"
                  >
                    Kirim Request
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
