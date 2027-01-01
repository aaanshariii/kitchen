import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  MapPin,
  Pencil,
  Printer,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { AttendanceRecord, KitchenConfig, StaffProfile } from '../types/kitchen';
import {
  calculateShiftLateness,
  downloadCsvFile,
  getActiveShiftLabel,
  isWithinGeofence,
} from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { getTodayStr } from '../data/seedData';
import { speakIndonesian } from '../utils/sound';

interface AttendanceViewProps {
  user: StaffProfile;
  config: KitchenConfig;
  onUpdateConfig: (next: KitchenConfig) => void;
  records: AttendanceRecord[];
  onAddRecord: (rec: AttendanceRecord) => void;
  onUpdateRecord: (rec: AttendanceRecord) => void;
  onDeleteRecord: (id: string) => void;
  onCheckOut: (recordId: string) => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  user,
  config,
  onUpdateConfig,
  records,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onCheckOut,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const configRef = useRef<KitchenConfig>(config);
  configRef.current = config;

  const [cameraActive, setCameraActive] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDistance, setGpsDistance] = useState<number | null>(null);
  const [withinArea, setWithinArea] = useState<boolean | null>(null);
  const [filterDate, setFilterDate] = useState<string>('');
  const [radiusInput, setRadiusInput] = useState<number>(config.radiusMeters);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  const [editingRec, setEditingRec] = useState<AttendanceRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editCheckIn, setEditCheckIn] = useState('');
  const [editCheckOut, setEditCheckOut] = useState('');
  const [editLate, setEditLate] = useState('0');
  const [editStatus, setEditStatus] = useState<AttendanceRecord['status']>('hadir');

  const canManage = canManageKitchen(user.role);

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
      html: `<div style="width:28px;height:28px;border-radius:50%;background:#10b981;border:3px solid white;box-shadow:0 3px 10px rgba(16,185,129,0.5);"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([config.lat, config.lng], {
      icon,
      draggable: canManage,
    }).addTo(map);

    const circle = L.circle([config.lat, config.lng], {
      radius: config.radiusMeters,
      color: '#059669',
      fillColor: '#34d399',
      fillOpacity: 0.18,
      weight: 2,
    }).addTo(map);

    if (canManage) {
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        circle.setLatLng(pos);
        onUpdateConfig({ ...configRef.current, lat: pos.lat, lng: pos.lng });
      });
    }

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 250);
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      map.remove();
      mapRef.current = null;
    };
  }, [canManage]);

  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(config.radiusMeters);
    }
    setRadiusInput(config.radiusMeters);
  }, [config.radiusMeters]);

  useEffect(() => {
    if (!editingRec) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingRec(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingRec]);

  useEffect(() => {
    if (cameraActive && !photoDataUrl && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive, photoDataUrl]);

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
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setPermissionError(
          'Browser ini belum support kamera langsung. Coba buka pakai Chrome/Safari terbaru lewat link HTTPS ya.'
        );
      } else {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      }
    } catch {
      setPermissionError(
        'Kamera belum dikasih izin nih. Tap ikon gembok di samping alamat web Chrome lalu pilih Izinkan Kamera & Lokasi.'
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
              text: `Waduh, kamu di luar zona dapur (${check.distanceMeters}m dari titik resto, batas ${config.radiusMeters}m).`,
            });
          } else {
            setFeedback({
              tone: 'ok',
              text: `Mantap! Lokasi pas di area dapur (${check.distanceMeters}m dari titik resto).`,
            });
          }
        },
        () => {
          setPermissionError(
            'Lokasi GPS belum kebaca atau izinnya mati. Nyalain Lokasi di HP / Chrome terus coba lagi ya.'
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
      text: `Simulasi lokasi aktif di area dapur (${check.distanceMeters}m dari titik resto).`,
    });
  };

  const capturePhoto = (): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    setPhotoDataUrl(dataUrl);
    return dataUrl;
  };

  const handleCheckIn = () => {
    let finalPhoto = photoDataUrl;
    if (cameraActive && !finalPhoto) {
      finalPhoto = capturePhoto();
    }
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const activeShift = getActiveShiftLabel(now.getHours());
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
      shiftName: `${activeShift.name} ${activeShift.range}`,
      checkInTime: hhmm,
      lateMinutes,
      distanceMeters: distance,
      withinArea: inside,
      status,
      photoDataUrl: finalPhoto || undefined,
    };

    onAddRecord(newRecord);
    if (!inside) {
      setFeedback({
        tone: 'warn',
        text: `Kamu di luar area dapur (${distance}m). Absen tetap kecatat sebagai warning buat Head Chef.`,
      });
    } else if (lateMinutes > 0) {
      setFeedback({
        tone: 'warn',
        text: `Absen masuk kecatat jam ${hhmm} (${activeShift.name}). Telat ${lateMinutes} menit, gaskeun fokus!`,
      });
    } else {
      setFeedback({
        tone: 'ok',
        text: `Slay, ${user.name}! Absen masuk sukses jam ${hhmm} (${activeShift.name}).`,
      });
    }
    speakIndonesian(inside ? `Hadir, ${user.name}` : `Peringatan, di luar area dapur`);
  };

  const openEditRecord = (rec: AttendanceRecord) => {
    setEditingRec(rec);
    setEditStaffName(rec.staffName);
    setEditCheckIn(rec.checkInTime);
    setEditCheckOut(rec.checkOutTime || '');
    setEditLate(String(rec.lateMinutes));
    setEditStatus(rec.status);
  };

  const handleSaveEditRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRec) return;
    onUpdateRecord({
      ...editingRec,
      staffName: editStaffName.trim() || editingRec.staffName,
      checkInTime: editCheckIn.trim() || editingRec.checkInTime,
      checkOutTime: editCheckOut.trim() || undefined,
      lateMinutes: Math.max(0, parseInt(editLate, 10) || 0),
      status: editStatus,
      withinArea: editStatus !== 'luar_area',
    });
    setEditingRec(null);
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
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Absen Shift & Selfie GPS
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1 tabular-nums">
            Zona aman {config.radiusMeters} meter · Shift {config.shiftStart} – {config.shiftEnd}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] hover:border-[#7c3aed]/50 font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[46px] px-4 rounded-2xl bg-white/90 dark:bg-[#221b38] border border-[#e3dbf5] dark:border-[#342a54] hover:border-[#7c3aed]/50 font-bold text-sm text-[#1f1735] dark:text-[#f5f2ff] inline-flex items-center gap-2 transition"
          >
            <Printer className="w-4 h-4" />
            Cetak PDF
          </button>
        </div>
      </div>

      {permissionError && (
        <div className="rounded-3xl bg-gradient-to-br from-[#ffe2ea] to-[#ffd2df] dark:from-[#3d1729] dark:to-[#4f1d34] border border-[#f9b6cb] dark:border-[#732f4f] p-5 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-7 h-7 text-[#be123c] dark:text-[#fda4af] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#7f1030] dark:text-[#ffe4ea]">
                Izin Kamera / Lokasi Belum Nyala
              </h2>
              <p className="text-sm sm:text-base text-[#9f1239] dark:text-[#fecdd8] mt-1">
                {permissionError}
              </p>
              <ol className="mt-2 text-sm text-[#881337] dark:text-[#ffd6e0] list-decimal list-inside space-y-1">
                <li>Tap ikon gembok / setelan di kiri alamat website Chrome.</li>
                <li>
                  Ubah <strong>Kamera</strong> dan <strong>Lokasi</strong> jadi{' '}
                  <strong>Izinkan</strong>.
                </li>
                <li>Tap tombol di bawah buat coba ulang.</li>
              </ol>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={requestCameraAndGps}
              className="min-h-[48px] px-5 rounded-2xl bg-[#be123c] hover:bg-[#9f1239] text-white font-bold text-sm inline-flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              Izinkan Lokasi & Kamera
            </button>
            <button
              type="button"
              onClick={simulateAtKitchen}
              className="min-h-[48px] px-5 rounded-2xl bg-white/90 dark:bg-[#2a1524] border border-[#f4a4be] dark:border-[#732f4f] text-[#9f1239] dark:text-[#fecdd8] font-bold text-sm"
            >
              Coba Simulasi Dapur
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-sm sm:text-base font-semibold flex items-center gap-3 ${
            feedback.tone === 'ok'
              ? 'bg-gradient-to-r from-[#ddf8ee] to-[#c4f0df] dark:from-[#0e352b] dark:to-[#134639] border-[#a9e8cf] dark:border-[#1f6b56] text-[#065f46] dark:text-[#a7f3d0]'
              : 'bg-gradient-to-r from-[#ffe8dc] to-[#ffd8c2] dark:from-[#3d2116] dark:to-[#4d2a1b] border-[#f9c6aa] dark:border-[#703d27] text-[#9a3412] dark:text-[#fed7aa]'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="w-6 h-6 shrink-0" />
          ) : (
            <AlertTriangle className="w-6 h-6 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Camera + Check In Card */}
        <section className="y2k-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              1. Selfie Check-In
            </h2>
            <span className="text-xs font-bold text-[#059669] dark:text-[#6ee7b7]">
              Matcha Check
            </span>
          </div>

          <div className="relative aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#ddf8ee] via-[#f2ecff] to-[#def0ff] dark:from-[#122b25] dark:via-[#1e1834] dark:to-[#15253d] overflow-hidden border border-[#d6cef0] dark:border-[#342a54] flex items-center justify-center">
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
                <div className="w-16 h-16 rounded-2xl bg-white/80 dark:bg-[#241d3c] border border-[#dfd7f2] dark:border-[#3a2f5c] mx-auto flex items-center justify-center">
                  <Camera className="w-8 h-8 text-[#059669] dark:text-[#6ee7b7]" />
                </div>
                <p className="mt-3 text-base font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                  Kamera masih standby nih
                </p>
                <p className="text-sm text-[#5e527a] dark:text-[#b9afd4] mt-1">
                  Tap tombol di bawah buat ambil selfie & deteksi GPS otomatis
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={requestCameraAndGps}
              className="min-h-[50px] px-4 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#7c3aed]/20"
            >
              <MapPin className="w-5 h-5" />
              <span>Buka Kamera & GPS</span>
            </button>
            {photoDataUrl ? (
              <button
                type="button"
                onClick={() => {
                  setPhotoDataUrl(null);
                  if (!cameraActive) {
                    requestCameraAndGps();
                  }
                }}
                className="min-h-[50px] px-4 rounded-2xl border border-[#dfd7f2] dark:border-[#3a2f5c] bg-white dark:bg-[#221b38] hover:border-[#7c3aed]/50 text-[#1f1735] dark:text-[#f5f2ff] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                <span>Foto Ulang</span>
              </button>
            ) : cameraActive ? (
              <button
                type="button"
                onClick={capturePhoto}
                className="min-h-[50px] px-4 rounded-2xl border border-[#dfd7f2] dark:border-[#3a2f5c] bg-white dark:bg-[#221b38] hover:border-[#7c3aed]/50 text-[#1f1735] dark:text-[#f5f2ff] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                <span>Jepret Selfie</span>
              </button>
            ) : null}
            {!cameraActive && !photoDataUrl && (
              <button
                type="button"
                onClick={simulateAtKitchen}
                className="min-h-[50px] px-4 rounded-2xl border border-[#dfd7f2] dark:border-[#3a2f5c] bg-white dark:bg-[#221b38] hover:border-[#7c3aed]/50 text-[#473b66] dark:text-[#d8cef0] font-bold text-sm sm:text-base"
              >
                Simulasi di Dapur
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleCheckIn}
              className="flex-1 min-h-[56px] rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-display font-extrabold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#10b981]/25"
            >
              <CheckCircle2 className="w-6 h-6" />
              <span>Gaskan Absen Masuk</span>
            </button>
            {activeTodayRecord && !activeTodayRecord.checkOutTime && (
              <button
                type="button"
                onClick={() => onCheckOut(activeTodayRecord.id)}
                className="min-h-[56px] px-5 rounded-2xl bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735] font-bold text-sm sm:text-base transition"
              >
                Absen Pulang
              </button>
            )}
          </div>

          <p className="text-xs sm:text-sm text-[#6b5f87] dark:text-[#9f93be] tabular-nums">
            Status GPS:{' '}
            {gpsCoords
              ? `${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)} · Jarak ${gpsDistance}m`
              : 'Belum ke-detect (tap Buka Kamera & GPS atau Simulasi)'}
          </p>
        </section>

        {/* Geofencing Map Card */}
        <section className="y2k-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
              2. Peta Zona Dapur
            </h2>
            <span className="text-sm font-bold text-[#059669] dark:text-[#6ee7b7] tabular-nums">
              Radius {config.radiusMeters}m
            </span>
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-72 rounded-2xl overflow-hidden border border-[#dfd7f2] dark:border-[#342a54] z-10"
          />
          {canManage ? (
            <div className="space-y-2">
              <label
                htmlFor="radius-range"
                className="block text-sm font-semibold text-[#473b66] dark:text-[#c9bfe2]"
              >
                Geser pin hijau buat ubah titik dapur · Atur radius ({radiusInput} meter):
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
                  className="flex-1 accent-[#7c3aed]"
                />
                <span className="font-mono font-bold text-[#1f1735] dark:text-[#f5f2ff] w-16 text-right tabular-nums">
                  {radiusInput}m
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#5e527a] dark:text-[#b9afd4]">
              Titik lokasi dapur diatur sama Head Chef / Owner. Absen di luar lingkaran hijau bakal
              otomatis ke-flag.
            </p>
          )}
        </section>
      </div>

      {/* Attendance History */}
      <section className="y2k-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#1f1735] dark:text-[#f5f2ff]">
            Rekap Absen Tim
          </h2>
          <div className="flex items-center gap-2 no-print">
            <label
              htmlFor="att-date"
              className="text-sm font-semibold text-[#5e527a] dark:text-[#b9afd4] whitespace-nowrap"
            >
              Filter Tanggal:
            </label>
            <input
              id="att-date"
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate('')}
                className="min-h-[44px] px-3 rounded-xl bg-[#f1ecff] dark:bg-[#2a2146] text-sm font-bold text-[#5b2eff] dark:text-[#c4b5fd]"
              >
                Semua
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#ebe4fa] dark:border-[#2e254c] text-xs uppercase tracking-wide text-[#6b5f87] dark:text-[#9f93be]">
                <th className="py-3 pr-4 font-bold">Tanggal</th>
                <th className="py-3 pr-4 font-bold">Nama Kru</th>
                <th className="py-3 pr-4 font-bold">Shift</th>
                <th className="py-3 pr-4 font-bold">Masuk / Pulang</th>
                <th className="py-3 pr-4 font-bold text-right">Telat</th>
                <th className="py-3 pr-4 font-bold text-right">Status</th>
                {canManage && <th className="py-3 font-bold text-right no-print">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2ecff] dark:divide-[#261f40] text-sm sm:text-base">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-8 text-center text-[#6b5f87] dark:text-[#9f93be]"
                  >
                    Belum ada data absen di tanggal ini nih.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const isConfirming = confirmDeleteId === rec.id;
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-[#f7f4ff] dark:hover:bg-[#201936] transition"
                    >
                      <td className="py-3.5 pr-4 tabular-nums text-[#5e527a] dark:text-[#b9afd4]">
                        {rec.date}
                      </td>
                      <td className="py-3.5 pr-4 font-bold text-[#1f1735] dark:text-[#f5f2ff]">
                        {rec.staffName}
                      </td>
                      <td className="py-3.5 pr-4 text-xs sm:text-sm text-[#5e527a] dark:text-[#b9afd4]">
                        {rec.shiftName}
                      </td>
                      <td className="py-3.5 pr-4 font-mono tabular-nums text-[#473b66] dark:text-[#c9bfe2]">
                        {rec.checkInTime} / {rec.checkOutTime || '—'}
                      </td>
                      <td className="py-3.5 pr-4 text-right tabular-nums text-[#473b66] dark:text-[#c9bfe2]">
                        {rec.lateMinutes > 0 ? `${rec.lateMinutes} mnt` : '0 mnt'}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-bold">
                        {rec.status === 'hadir' && (
                          <span className="text-[#059669] dark:text-[#6ee7b7]">Hadir</span>
                        )}
                        {rec.status === 'telat' && (
                          <span className="text-[#c2410c] dark:text-[#fdba74]">Telat</span>
                        )}
                        {rec.status === 'luar_area' && (
                          <span className="text-[#be123c] dark:text-[#fda4af]">Di Luar Zona</span>
                        )}
                      </td>
                      {canManage && (
                        <td className="py-3.5 text-right no-print">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              aria-label={`Edit absen ${rec.staffName}`}
                              onClick={() => openEditRecord(rec)}
                              className="w-9 h-9 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteRecord(rec.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="min-h-[36px] px-2.5 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                                >
                                  Hapus!
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[36px] px-2 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Hapus absen ${rec.staffName}`}
                                onClick={() => setConfirmDeleteId(rec.id)}
                                className="w-9 h-9 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editingRec && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingRec(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                Edit Data Absen
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setEditingRec(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditRecord} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="eatt-name"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama Kru
                </label>
                <input
                  id="eatt-name"
                  required
                  value={editStaffName}
                  onChange={(e) => setEditStaffName(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="eatt-in"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Jam Masuk
                  </label>
                  <input
                    id="eatt-in"
                    type="time"
                    value={editCheckIn}
                    onChange={(e) => setEditCheckIn(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="eatt-out"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Jam Pulang
                  </label>
                  <input
                    id="eatt-out"
                    type="time"
                    value={editCheckOut}
                    onChange={(e) => setEditCheckOut(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="eatt-late"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Telat (Menit)
                  </label>
                  <input
                    id="eatt-late"
                    type="number"
                    min="0"
                    value={editLate}
                    onChange={(e) => setEditLate(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="eatt-status"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="eatt-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as AttendanceRecord['status'])}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  >
                    <option value="hadir">Hadir</option>
                    <option value="telat">Telat</option>
                    <option value="luar_area">Di Luar Zona</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRec(null)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
