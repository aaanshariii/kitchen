import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Info,
  PackageX,
  Send,
  Smartphone,
  UtensilsCrossed,
  ClipboardList,
} from 'lucide-react';
import type { PushChannelKey, PushPreferences, UserRole } from '../types/kitchen';
import {
  type PushServerStatus,
  dispatchKitchenPush,
  fetchPushServerStatus,
  isIOSDevice,
  isStandalonePwa,
  isWebPushSupported,
  subscribeDeviceForPush,
  syncPushPreferencesToServer,
  unsubscribeDeviceFromPush,
} from '../utils/pushNotifications';
import { buildPushPayload } from '../utils/kitchenLogic';

interface PushSettingsCardProps {
  role: UserRole;
  pushPrefs: PushPreferences;
  onUpdatePushPrefs: (next: PushPreferences) => void;
  onSendDailySummaryNow: () => void;
  onSavedNotice: (message: string) => void;
}

const CHANNEL_META: {
  key: PushChannelKey;
  title: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'newOrder',
    title: 'Order Baru Masuk (KDS)',
    desc: 'Notif prioritas tinggi tiap ada pesanan baru dari kasir.',
    icon: <BellRing className="w-4 h-4 text-[#2563eb] dark:text-[#93c5fd]" />,
  },
  {
    key: 'overdueOrder',
    title: 'Order Telat (> 15 Menit)',
    desc: 'Peringatan otomatis kalau order belum selesai lewat batas waktu.',
    icon: <Clock className="w-4 h-4 text-[#be123c] dark:text-[#fda4af]" />,
  },
  {
    key: 'lowStock',
    title: 'Stok Menipis & Expired (H-2)',
    desc: 'Kabar cepat saat bahan di bawah minimum atau mau kedaluwarsa.',
    icon: <PackageX className="w-4 h-4 text-[#c2410c] dark:text-[#fdba74]" />,
  },
  {
    key: 'menuSoldOut',
    title: 'Menu Habis Otomatis',
    desc: 'Info langsung ke kasir & owner saat sisa porsi menu jadi 0.',
    icon: <UtensilsCrossed className="w-4 h-4 text-[#7c3aed] dark:text-[#c4b5fd]" />,
  },
  {
    key: 'handoverDaily',
    title: 'Serah Terima & Ringkasan Harian',
    desc: 'Catatan handover penting dan rekap omzet/stok harian.',
    icon: <ClipboardList className="w-4 h-4 text-[#059669] dark:text-[#6ee7b7]" />,
  },
];

export const PushSettingsCard: React.FC<PushSettingsCardProps> = ({
  role,
  pushPrefs,
  onUpdatePushPrefs,
  onSendDailySummaryNow,
  onSavedNotice,
}) => {
  const [serverStatus, setServerStatus] = useState<PushServerStatus>({
    configured: false,
    publicKey: null,
    checked: false,
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'info' | 'err'; text: string } | null>(
    null
  );
  const supported = isWebPushSupported();
  const isIOS = isIOSDevice();
  const isStandalone = isStandalonePwa();
  const browserPerm =
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';

  useEffect(() => {
    let active = true;
    fetchPushServerStatus().then((st) => {
      if (active) setServerStatus(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleEnable = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      if (pushPrefs.enabled) {
        await unsubscribeDeviceFromPush();
        onUpdatePushPrefs({ ...pushPrefs, enabled: false });
        setFeedback({ tone: 'info', text: 'Notifikasi perangkat ini dinonaktifkan.' });
        onSavedNotice('Notifikasi Web Push dimatikan.');
      } else {
        const res = await subscribeDeviceForPush(role, pushPrefs.channels, serverStatus.publicKey);
        if (res.ok) {
          onUpdatePushPrefs({ ...pushPrefs, enabled: true });
          setFeedback({ tone: 'ok', text: res.message });
          onSavedNotice(res.mode === 'vapid' ? 'Web Push VAPID aktif!' : 'Notifikasi lokal aktif!');
        } else {
          setFeedback({ tone: 'err', text: res.message });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleChannel = async (key: PushChannelKey) => {
    const nextChannels = {
      ...pushPrefs.channels,
      [key]: !pushPrefs.channels[key],
    };
    onUpdatePushPrefs({ ...pushPrefs, channels: nextChannels });
    if (pushPrefs.enabled && serverStatus.configured) {
      await syncPushPreferencesToServer(role, nextChannels);
    }
  };

  const handleTestNotification = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      if (supported && Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setFeedback({
            tone: 'err',
            text: 'Izin notifikasi belum diberikan. Izinkan dulu di browser ya.',
          });
          return;
        }
      }
      const payload = buildPushPayload('newOrder', {
        title: 'Tes Notif Order Baru #TEST',
        body: 'Mantap! Notifikasi Kitchen Helper siap membangunkan HP kamu.',
        tag: `kh-test-${Date.now()}`,
        url: '/#kds',
        urgent: true,
      });
      const res = await dispatchKitchenPush(payload, {
        localFallback: true,
        targetCurrentDeviceOnly: true,
      });
      if (res.serverSent > 0) {
        setFeedback({
          tone: 'ok',
          text: 'Tes Web Push VAPID terkirim ke perangkat ini!',
        });
      } else if (res.localShown) {
        setFeedback({
          tone: 'info',
          text: 'Notifikasi tes lokal tampil! Untuk push saat web ditutup, pastikan env VAPID di Netlify aktif.',
        });
      } else {
        setFeedback({
          tone: 'err',
          text: 'Browser ini memblokir notifikasi atau belum mendukung tampilan pop-up.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="y2k-card rounded-3xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#def0ff] to-[#eee4ff] dark:from-[#162b47] dark:to-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
              Notifikasi Web Push &amp; Alert Dapur
            </h2>
            <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-0.5">
              Terima notif order masuk, telat, stok menipis &amp; menu habis walau web ditutup atau HP dikunci.
            </p>
          </div>
        </div>
        <span
          className={`self-start px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap ${
            serverStatus.configured
              ? 'bg-[#ddf8ee] dark:bg-[#0e352b] text-[#065f46] dark:text-[#a7f3d0]'
              : 'bg-[#ffe8dc] dark:bg-[#3d2116] text-[#9a3412] dark:text-[#fed7aa]'
          }`}
        >
          {!serverStatus.checked
            ? 'Cek server...'
            : serverStatus.configured
            ? 'Server VAPID Aktif'
            : 'Mode Lokal (VAPID blm diset)'}
        </span>
      </div>

      {/* iOS Guidance */}
      {isIOS && !isStandalone && (
        <div className="rounded-2xl border border-[#b6d8fb] dark:border-[#294c78] bg-[#def0ff]/75 dark:bg-[#162b47]/65 p-3.5 text-xs sm:text-sm text-[#0f3766] dark:text-[#d2e9ff] flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>Pengguna iPhone/iPad:</strong> tap tombol <strong>Share</strong> di Safari lalu pilih{' '}
            <strong>Add to Home Screen</strong> agar Web Push bisa masuk di layar kunci (iOS 16.4+).
          </p>
        </div>
      )}

      {/* Honest Netlify VAPID guidance when not configured yet */}
      {serverStatus.checked && !serverStatus.configured && (
        <div className="rounded-2xl border border-[#f8c2a4] dark:border-[#6e3e27] bg-[#fff5ef] dark:bg-[#2a1811] p-3.5 text-xs sm:text-sm text-[#63250b] dark:text-[#ffe0cf] flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Saat ini berjalan dalam <strong>mode notifikasi lokal</strong>. Agar notif tetap masuk saat aplikasi ditutup &amp; HP dikunci, tambahkan{' '}
            <code className="font-mono font-bold">VAPID_PUBLIC_KEY</code>,{' '}
            <code className="font-mono font-bold">VAPID_PRIVATE_KEY</code>, dan{' '}
            <code className="font-mono font-bold">VAPID_SUBJECT</code> di Environment Variables Netlify.
          </p>
        </div>
      )}

      {!supported && (
        <p className="text-sm font-bold text-[#be123c] dark:text-[#fda4af]">
          Browser ini tidak mendukung Web Push API. Gunakan Chrome, Edge, Firefox, atau Safari PWA terbaru.
        </p>
      )}

      {/* Primary Action Row */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          disabled={!supported || busy}
          onClick={handleToggleEnable}
          className={`flex-1 min-h-[48px] px-5 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-50 ${
            pushPrefs.enabled
              ? 'bg-[#ffe2ea] dark:bg-[#401528] text-[#9f1239] dark:text-[#fecdd8] border border-[#f8b9cb] dark:border-[#78294c]'
              : 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white shadow-sm shadow-[#7c3aed]/25'
          }`}
        >
          {pushPrefs.enabled ? <BellOff className="w-4 h-4" /> : <BellRing className="w-4 h-4" />}
          <span>
            {busy
              ? 'Memproses...'
              : pushPrefs.enabled
              ? 'Matikan Notifikasi Push'
              : 'Aktifkan Notifikasi Web Push'}
          </span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={handleTestNotification}
          className="min-h-[48px] px-5 rounded-2xl border border-[#b6d8fb] dark:border-[#294c78] bg-[#def0ff] dark:bg-[#162b47] text-[#0f3766] dark:text-[#d2e9ff] font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" />
          <span>Kirim Tes Notifikasi</span>
        </button>

        <button
          type="button"
          onClick={onSendDailySummaryNow}
          className="min-h-[48px] px-4 rounded-2xl border border-[#ace3ce] dark:border-[#1f5c4c] bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b4a37] dark:text-[#b7f4df] font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <ClipboardList className="w-4 h-4" />
          <span>Push Ringkasan</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl p-3 text-xs sm:text-sm font-bold flex items-center gap-2 ${
            feedback.tone === 'ok'
              ? 'bg-[#ddf8ee] dark:bg-[#0e352b] text-[#0b4a37] dark:text-[#b7f4df]'
              : feedback.tone === 'err'
              ? 'bg-[#ffe2ea] dark:bg-[#401528] text-[#9f1239] dark:text-[#fecdd8]'
              : 'bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#3d1c75] dark:text-[#e6dcff]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Channel Toggles */}
      <div className="pt-2 border-t border-[#eae5f5] dark:border-[#2b2246]">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#5e527a] dark:text-[#b9afd4]">
            Pilih Jenis Notifikasi
          </p>
          <span className="text-[11px] text-[#6b5f87] dark:text-[#9f93be]">
            Izin browser: <strong>{browserPerm}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {CHANNEL_META.map((ch) => {
            const on = pushPrefs.channels[ch.key];
            return (
              <button
                key={ch.key}
                type="button"
                aria-pressed={on}
                onClick={() => handleToggleChannel(ch.key)}
                className={`text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
                  on
                    ? 'bg-[#faf8ff] dark:bg-[#1f1735] border-[#cfb5fb] dark:border-[#4b3582]'
                    : 'bg-white/60 dark:bg-[#140f24]/60 border-[#eae5f5] dark:border-[#2b2246] opacity-70'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 shrink-0">{ch.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff] leading-tight">
                      {ch.title}
                    </p>
                    <p className="text-xs text-[#6b5f87] dark:text-[#a89bc7] mt-0.5">{ch.desc}</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                    on
                      ? 'bg-[#5b2eff] text-white'
                      : 'bg-[#ebe6f6] dark:bg-[#2a2146] text-[#6b5f87] dark:text-[#a89bc7]'
                  }`}
                >
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
