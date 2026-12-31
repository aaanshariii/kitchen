import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  MapPin,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import type { AttendanceRecord, KitchenConfig, StaffProfile } from '../types/kitchen';
import {
  calculateShiftLateness,
  downloadCsvFile,
  isWithinGeofence,
} from '../utils/kitchenLogic';
import { getTodayStr } from '../data/seedData';
import { speakIndonesian } from '../utils/sound';

interface AttendanceViewProps {
  user: StaffProfile;
  config: KitchenConfig;
  onUpdateConfig: (next: KitchenConfig) => void;
  records: AttendanceRecord[];
  onAddRecord: (rec: AttendanceRecord) => void;
  onCheckOut: (recordId: string) => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  user,
  config,
  onUpdateConfig,
  records,
  onAddRecord,
  onCheckOut,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDistance, setGpsDistance] = useState<number | null>(null);
  const [withinArea, setWithinArea] = useState<boolean | null>(null);
  const [filterDate, setFilterDate] = useState<string>('');
  const [radiusInput, setRadiusInput] = useState<number>(config.radiusMeters);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  const canEditMap = user.role === 'head_chef' || user.role === 'owner';

  // Init Leaflet map for kitchen geofencing
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [config.lat, config.lng],
      zoom: 16,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const icon = L.divIcon({
      className: 'custom-kitchen-pin',
      html: `<div style="width:28px;height:28px;border-radius:50%;background:#15803d;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([config.lat, config.lng], {
      icon,
      draggable: canEditMap,
    }).addTo(map);

    const circle = L.circle([config.lat, config.lng], {
      radius: config.radiusMeters,
      color: '#15803d',
      fillColor: '#22c55e',
      fillOpacity: 0.16,
      weight: 2,
    }).addTo(map);

    if (canEditMap) {
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        circle.setLatLng(pos);
        onUpdateConfig({ ...config, lat: pos.lat, lng: pos.lng });
      });
    }

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [canEditMap]);

  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(config.radiusMeters);
    }
    setRadiusInput(config.radiusMeters);
  }, [config.radiusMeters]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const requestCameraAndGps = async () => {
    setPermissionError(null);
    setFeedback(null);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraActive(true);
      }
    } catch {
      setPermissionError(
        'Kamera belum diizinkan oleh browser. Tekan tombol gembok di samping alamat web Chrome lalu pilih Izinkan Kamera & Lokasi.'
      );
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setGpsCoords(coords);
          const check = isWithinGeofence(
            coords.lat,
            coords.lng,
            config.lat,
            config.lng,
            config.radiusMeters
          );
          setGpsDistance(check.distanceMeters);
          setWithinArea(check.within);
          if (!check.within) {
            setFeedback({
              tone: 'warn',
              text: `Kamu di luar area dapur (${check.distanceMeters} meter dari titik resto, batas ${config.radiusMeters}m).`,
            });
          } else {
            setFeedback({
              tone: 'ok',
              text: `Lokasi cocok di area dapur (${check.distanceMeters} meter dari titik resto).`,
            });
          }
        },
        () => {
          setPermissionError(
            'Lokasi GPS belum diizinkan atau sinyal lemah. Aktifkan Lokasi di HP / Chrome lalu tekan coba lagi.'
          );
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  };

  const simulateAtKitchen = () => {
    setPermissionError(null);
    const coords = { lat: config.lat + 0.0002, lng: config.lng + 0.0001 };
    setGpsCoords(coords);
    const check = isWithinGeofence(coords.lat, coords.lng, config.lat, config.lng, config.radiusMeters);
    setGpsDistance(check.distanceMeters);
    setWithinArea(check.within);
    setFeedback({
      tone: 'ok',
      text: `Simulasi lokasi di area dapur (${check.distanceMeters} meter dari titik resto).`,
    });
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.72));
    }
  };

  const handleCheckIn = () => {
    if (cameraActive && !photoDataUrl) {
      capturePhoto();
    }
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const lateMinutes = calculateShiftLateness(hhmm, config.shiftStart);
    const distance = gpsDistance ?? 25;
    const inside = withinArea ?? true;
    const status: AttendanceRecord['status'] = !inside
      ? 'luar_area'
      : lateMinutes > 0
      ? 'telat'
      : 'hadir';

    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      staffName: user.name,
      staffRole: user.role,
      date: getTodayStr(),
      shiftName: `Shift Pagi ${config.shiftStart} - ${config.shiftEnd}`,
      checkInTime: hhmm,
      lateMinutes,
      distanceMeters: distance,
      withinArea: inside,
      status,
      photoDataUrl: photoDataUrl || undefined,
    };

    onAddRecord(newRecord);
    if (!inside) {
      setFeedback({
        tone: 'warn',
        text: `Kamu di luar area dapur (${distance}m). Absen tetap tercatat sebagai peringatan untuk Head Chef.`,
      });
    } else if (lateMinutes > 0) {
      setFeedback({
        tone: 'warn',
        text: `Absen tercatat pukul ${hhmm}. Terlambat ${lateMinutes} menit.`,
      });
    } else {
      setFeedback({
        tone: 'ok',
        text: `Hadir, ${user.name}! Absen masuk berhasil pukul ${hhmm}.`,
      });
    }
    speakIndonesian(inside ? `Hadir, ${user.name}` : `Peringatan, di luar area dapur`);
  };

  const todayStr = getTodayStr();
  const activeTodayRecord = records.find((r) => r.date === todayStr && r.staffName === user.name);
  const filteredRecords = filterDate ? records.filter((r) => r.date === filterDate) : records;

  const handleExportCsv = () => {
    downloadCsvFile(
      `rekap-absen-${todayStr}.csv`,
      ['Tanggal', 'Nama Staff', 'Shift', 'Jam Masuk', 'Jam Pulang', 'Telat (Menit)', 'Jarak (m)', 'Status'],
      filteredRecords.map((r) => [
        r.date,
        r.staffName,
        r.shiftName,
        r.checkInTime,
        r.checkOutTime || '-',
        r.lateMinutes,
        r.distanceMeters,
        r.status === 'hadir' ? 'Hadir' : r.status === 'telat' ? 'Telat' : 'Di Luar Area',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Absen Shift + GPS + Kamera</h1>
          <p className="text-base text-slate-600 mt-1">
            Radius dapur {config.radiusMeters} meter · Shift {config.shiftStart} - {config.shiftEnd}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 font-bold text-sm text-slate-800 inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[48px] px-4 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 font-bold text-sm text-slate-800 inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Cetak PDF
          </button>
        </div>
      </div>

      {permissionError && (
        <div className="rounded-3xl bg-red-50 border border-red-200 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-7 h-7 text-red-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-bold text-red-900">Izin Kamera / Lokasi Ditolak</h2>
              <p className="text-base text-red-800 mt-1">{permissionError}</p>
              <ol className="mt-2 text-sm text-red-900 list-decimal list-inside space-y-1">
                <li>Klik ikon gembok / setelan di sebelah kiri alamat website Chrome.</li>
                <li>Ubah <strong>Kamera</strong> dan <strong>Lokasi</strong> menjadi <strong>Izinkan</strong>.</li>
                <li>Tekan tombol besar di bawah untuk mencoba kembali.</li>
              </ol>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={requestCameraAndGps}
              className="min-h-[48px] px-5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold text-base inline-flex items-center gap-2"
            >
              <Camera className="w-5 h-5" />
              IZINKAN LOKASI & KAMERA
            </button>
            <button
              type="button"
              onClick={simulateAtKitchen}
              className="min-h-[48px] px-5 rounded-xl bg-white border border-red-300 text-red-800 font-bold text-base"
            >
              Uji Lokasi Dapur
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-base font-semibold flex items-center gap-3 ${
            feedback.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Camera + Check In Card */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <h2 className="text-xl font-bold text-slate-900">1. Foto Wajah & Absen</h2>
          <div className="relative aspect-[4/3] rounded-2xl bg-slate-100 overflow-hidden border border-slate-200 flex items-center justify-center">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt="Foto bukti absen"
                className="w-full h-full object-cover"
              />
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
            )}
            {!cameraActive && !photoDataUrl && (
              <div className="text-center p-6">
                <Camera className="w-12 h-12 text-slate-400 mx-auto" />
                <p className="mt-2 text-base font-semibold text-slate-600">
                  Kamera belum dinyalakan
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Tekan tombol di bawah untuk mengambil foto wajah & lokasi GPS
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={requestCameraAndGps}
              className="min-h-[52px] px-4 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition"
            >
              <MapPin className="w-5 h-5" />
              <span>Buka Kamera & GPS</span>
            </button>
            {cameraActive && (
              <button
                type="button"
                onClick={capturePhoto}
                className="min-h-[52px] px-4 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-bold text-base inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                <span>Ambil Foto Bukti</span>
              </button>
            )}
            {!cameraActive && (
              <button
                type="button"
                onClick={simulateAtKitchen}
                className="min-h-[52px] px-4 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-base"
              >
                Simulasi Titik Dapur
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleCheckIn}
              className="flex-1 min-h-[58px] rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg inline-flex items-center justify-center gap-2 transition"
            >
              <CheckCircle2 className="w-6 h-6" />
              <span>ABSEN MASUK SEKARANG</span>
            </button>
            {activeTodayRecord && !activeTodayRecord.checkOutTime && (
              <button
                type="button"
                onClick={() => onCheckOut(activeTodayRecord.id)}
                className="min-h-[58px] px-5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base"
              >
                Absen Pulang
              </button>
            )}
          </div>

          <p className="text-sm text-slate-500 tabular-nums">
            Status GPS:{' '}
            {gpsCoords
              ? `${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)} · Jarak ${gpsDistance}m`
              : 'Belum diambil (bisa tekan Buka Kamera & GPS)'}
          </p>
        </section>

        {/* Geofencing Map Card */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-slate-900">2. Peta Area Dapur (Geofencing)</h2>
            <span className="text-sm font-semibold text-emerald-700 tabular-nums">
              Radius {config.radiusMeters}m
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-72 rounded-2xl overflow-hidden border border-slate-200 z-10"
          />
          {canEditMap ? (
            <div className="space-y-2">
              <label htmlFor="radius-range" className="block text-sm font-semibold text-slate-700">
                Geser pin hijau di peta untuk mengubah titik dapur. Atur radius ({radiusInput} meter):
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="radius-range"
                  type="range"
                  min={50}
                  max={500}
                  step={10}
                  value={radiusInput}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setRadiusInput(v);
                    onUpdateConfig({ ...config, radiusMeters: v });
                  }}
                  className="flex-1 accent-emerald-700"
                />
                <span className="font-mono font-bold text-slate-800 w-16 text-right tabular-nums">
                  {radiusInput}m
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              Titik lokasi dapur diatur oleh Head Chef / Owner. Absen di luar lingkaran hijau akan ditandai peringatan.
            </p>
          )}
        </section>
      </div>

      {/* Attendance History */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">Rekap Kehadiran Staff</h2>
          <div className="flex items-center gap-2 no-print">
            <label htmlFor="att-date" className="text-sm font-semibold text-slate-700 whitespace-nowrap">
              Filter Tanggal:
            </label>
            <input
              id="att-date"
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-base"
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate('')}
                className="min-h-[44px] px-3 rounded-xl bg-slate-100 text-sm font-semibold text-slate-700"
              >
                Semua
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 text-sm text-slate-500">
                <th className="py-3 pr-4 font-semibold">Tanggal</th>
                <th className="py-3 pr-4 font-semibold">Nama Staff</th>
                <th className="py-3 pr-4 font-semibold">Masuk / Pulang</th>
                <th className="py-3 pr-4 font-semibold text-right">Telat</th>
                <th className="py-3 pr-4 font-semibold text-right">Jarak GPS</th>
                <th className="py-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-base">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Belum ada data absen untuk tanggal ini.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50">
                    <td className="py-3.5 pr-4 tabular-nums text-slate-700">{rec.date}</td>
                    <td className="py-3.5 pr-4 font-bold text-slate-900">{rec.staffName}</td>
                    <td className="py-3.5 pr-4 font-mono tabular-nums text-slate-700">
                      {rec.checkInTime} / {rec.checkOutTime || '—'}
                    </td>
                    <td className="py-3.5 pr-4 text-right tabular-nums text-slate-700">
                      {rec.lateMinutes > 0 ? `${rec.lateMinutes} mnt` : '0 mnt'}
                    </td>
                    <td className="py-3.5 pr-4 text-right tabular-nums text-slate-700">
                      {rec.distanceMeters} m
                    </td>
                    <td className="py-3.5 text-right font-bold">
                      {rec.status === 'hadir' && (
                        <span className="text-emerald-700">Hadir</span>
                      )}
                      {rec.status === 'telat' && (
                        <span className="text-amber-700">Telat</span>
                      )}
                      {rec.status === 'luar_area' && (
                        <span className="text-red-700">Di Luar Area</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
