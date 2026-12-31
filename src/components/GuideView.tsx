import React from 'react';
import { BellRing, Camera, MessageCircle, Package, Volume2 } from 'lucide-react';
import type { ActiveTab } from '../types/kitchen';
import { playKitchenBell, speakIndonesian } from '../utils/sound';

interface GuideViewProps {
  headChefPhone: string;
  onNavigate: (tab: ActiveTab) => void;
}

export const GuideView: React.FC<GuideViewProps> = ({ headChefPhone, onNavigate }) => {
  const steps = [
    {
      number: '1',
      title: 'Absen Masuk di HP',
      desc: 'Tekan tombol hijau ABSEN SHIFT, izinkan kamera dan lokasi di Chrome, lalu tekan ABSEN MASUK SEKARANG.',
      icon: <Camera className="w-9 h-9 text-emerald-700" />,
      bg: 'bg-emerald-50 border-emerald-200',
      action: () => onNavigate('attendance'),
      cta: 'Buka Absen Shift',
    },
    {
      number: '2',
      title: 'Terima Order di Tablet Dapur',
      desc: 'Saat ada order baru, alarm berbunyi terus. Tekan TERIMA & MULAI MASAK supaya alarm berhenti dan stok otomatis terpotong.',
      icon: <BellRing className="w-9 h-9 text-red-700" />,
      bg: 'bg-red-50 border-red-200',
      action: () => onNavigate('kds'),
      cta: 'Buka Order Masuk',
    },
    {
      number: '3',
      title: 'Cek Stok & Kirim Belanja ke WA',
      desc: 'Kalau bahan berwarna Kuning atau Merah, tekan BUAT LIST BELANJA lalu kirim langsung ke WhatsApp owner.',
      icon: <Package className="w-9 h-9 text-blue-700" />,
      bg: 'bg-blue-50 border-blue-200',
      action: () => onNavigate('stock'),
      cta: 'Buka Stok Dapur',
    },
  ];

  const waHref = `https://wa.me/${headChefPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
    'Halo Head Chef, saya butuh panduan memakai aplikasi Kitchen Helper.'
  )}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Cara Pakai (3 Langkah Mudah)</h1>
        <p className="text-base text-slate-600 mt-1">
          Panduan singkat berbahasa sederhana untuk semua staff dapur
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
                <span className="w-12 h-12 rounded-2xl bg-white font-extrabold text-2xl text-slate-900 flex items-center justify-center border border-slate-200">
                  {s.number}
                </span>
                {s.icon}
              </div>
              <h2 className="mt-5 text-2xl font-extrabold text-slate-900">{s.title}</h2>
              <p className="mt-2 text-base text-slate-700 leading-relaxed">{s.desc}</p>
            </div>
            <button
              type="button"
              onClick={s.action}
              className="w-full min-h-[50px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base"
            >
              {s.cta}
            </button>
          </div>
        ))}
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Uji Alarm Suara & Panduan Bicara</h2>
          <p className="text-base text-slate-600 mt-1">
            Pastikan volume HP / tablet dapur tidak di-mute agar bunyi pesanan baru terdengar jelas.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              playKitchenBell('new_order');
              speakIndonesian('Order baru masuk, silakan segera dicek');
            }}
            className="min-h-[50px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-base inline-flex items-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            Tes Suara Alarm
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[50px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-base inline-flex items-center gap-2"
          >
            <MessageCircle className="w-5 h-5" />
            Hubungi Head Chef
          </a>
        </div>
      </section>
    </div>
  );
};
