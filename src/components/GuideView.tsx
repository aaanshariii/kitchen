import React from 'react';
import { BellRing, CalendarClock, MessageCircle, Package, Volume2 } from 'lucide-react';
import type { ActiveTab } from '../types/kitchen';
import { playKitchenBell, speakIndonesian } from '../utils/sound';

interface GuideViewProps {
  headChefPhone: string;
  onNavigate: (tab: ActiveTab) => void;
  onOpenWaShare: (message: string, defaultPhone?: string) => void;
}

export const GuideView: React.FC<GuideViewProps> = ({
  headChefPhone,
  onNavigate,
  onOpenWaShare,
}) => {
  const steps = [
    {
      number: '1',
      title: 'Atur Reservasi & PO',
      desc: 'Tap kartu hijau RESERVASI & PO buat catat booking meja (anti bentrok!) atau pre-order catering lengkap dengan DP dan sisa tagihan.',
      icon: <CalendarClock className="w-8 h-8 text-[#0b664b] dark:text-[#7ef2c9]" />,
      bg: 'bg-gradient-to-br from-[#ddf8ee] to-[#c9f2e4] border-[#ace3ce] text-[#0b4a37] dark:from-[#0e352b] dark:to-[#134639] dark:border-[#1f5d4d] dark:text-[#c7f9e7]',
      action: () => onNavigate('bookings'),
      cta: 'Buka Reservasi & PO',
    },
    {
      number: '2',
      title: 'Terima Order di Tablet',
      desc: 'Kalau ada order baru masuk, alarm bakal bunyi terus. Tap Gaskeun Masak biar alarm berhenti dan stok auto kepotong.',
      icon: <BellRing className="w-8 h-8 text-[#be123c] dark:text-[#ff9ebb]" />,
      bg: 'bg-gradient-to-br from-[#ffe2ea] to-[#ffc8d8] border-[#f9b1c6] text-[#6d122c] dark:from-[#401528] dark:to-[#521b33] dark:border-[#78294c] dark:text-[#ffd6e2]',
      action: () => onNavigate('kds'),
      cta: 'Cek Order Masuk',
    },
    {
      number: '3',
      title: 'Stok Tipis? Share ke WA',
      desc: 'Kalau bahan udah kuning atau merah, tap Bikin List Belanja, pilih kontak WA (Head Chef/Owner/Supplier), dan langsung kirim!',
      icon: <Package className="w-8 h-8 text-[#1d5ca8] dark:text-[#91c9ff]" />,
      bg: 'bg-gradient-to-br from-[#def0ff] to-[#c6e1ff] border-[#aed2fc] text-[#0f3766] dark:from-[#162b47] dark:to-[#1d395e] dark:border-[#2c5282] dark:text-[#d2e9ff]',
      action: () => onNavigate('stock'),
      cta: 'Buka Stok Dapur',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
          Cara Pakai (3 Step Doang)
        </h1>
        <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
          Anti ribet, 2 menit langsung paham buat semua anak dapur.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {steps.map((s) => (
          <div
            key={s.number}
            className={`rounded-3xl border p-6 flex flex-col justify-between gap-5 ${s.bg}`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="w-12 h-12 rounded-2xl bg-white/80 dark:bg-black/25 font-mono font-extrabold text-2xl flex items-center justify-center">
                  {s.number}
                </span>
                {s.icon}
              </div>
              <h2 className="mt-5 font-display text-2xl font-extrabold">{s.title}</h2>
              <p className="mt-2 text-base opacity-90 leading-relaxed">{s.desc}</p>
            </div>
            <button
              type="button"
              onClick={s.action}
              className="w-full min-h-[50px] rounded-2xl bg-[#1f1735] dark:bg-white/95 hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-base transition"
            >
              {s.cta}
            </button>
          </div>
        ))}
      </div>

      <section className="y2k-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            Cek Volume Alarm Dapur
          </h2>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Pastikan HP / tablet dapur nggak di-mute biar bunyi order baru langsung kedengeran.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              playKitchenBell('new_order');
              speakIndonesian('Order baru masuk nih, gaspol dicek ya!');
            }}
            className="min-h-[50px] px-5 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold text-base inline-flex items-center gap-2 transition"
          >
            <Volume2 className="w-5 h-5" />
            Tes Bunyi Alarm
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenWaShare(
                'Halo Head Chef, aku butuh bantuan pakai Kitchen Helper nih!',
                headChefPhone
              )
            }
            className="min-h-[50px] px-5 rounded-2xl bg-gradient-to-r from-[#0d9488] to-[#059669] hover:opacity-95 text-white font-bold text-base inline-flex items-center gap-2 transition"
          >
            <MessageCircle className="w-5 h-5" />
            Chat Head Chef (WA)
          </button>
        </div>
      </section>
    </div>
  );
};
