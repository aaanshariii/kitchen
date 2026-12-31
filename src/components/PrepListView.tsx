import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Clock, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import type { PrepTask, StaffProfile } from '../types/kitchen';
import { getTodayStr } from '../data/seedData';

interface PrepListViewProps {
  user: StaffProfile;
  tasks: PrepTask[];
  onToggleTask: (id: string) => void;
  onAddTask: (task: PrepTask) => void;
}

export const PrepListView: React.FC<PrepListViewProps> = ({
  user,
  tasks,
  onToggleTask,
  onAddTask,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [assigneeName, setAssigneeName] = useState('Budi Santoso');
  const [deadline, setDeadline] = useState('10:00');
  const [timerMinutes, setTimerMinutes] = useState('30');
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [running, setRunning] = useState(false);

  const canCreate = user.role === 'head_chef' || user.role === 'owner';

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, secondsLeft]);

  const doneCount = tasks.filter((t) => t.completed).length;
  const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      id: `prep-${Date.now()}`,
      title: title.trim(),
      assigneeName: assigneeName.trim() || user.name,
      deadline,
      completed: false,
      timerMinutes: Math.max(1, parseInt(timerMinutes, 10) || 15),
      updatedAt: getTodayStr(),
    });
    setTitle('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Prep List Harian</h1>
          <p className="text-base text-slate-600 mt-1">
            Centang tugas yang sudah selesai agar Head Chef tahu progress langsung
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="min-h-[50px] px-5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-base inline-flex items-center gap-2 transition"
          >
            <Plus className="w-5 h-5" />
            <span>Tambah Tugas</span>
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold text-slate-600">Progress Persiapan Dapur</p>
            <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums mt-1">
              {doneCount} / {tasks.length} selesai
            </p>
          </div>
          <p className="text-3xl font-extrabold text-emerald-700 tabular-nums">{pct}%</p>
        </div>
        <div className="mt-4 h-4 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-emerald-600 rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* Active Task Timer */}
      {activeTimerId && (
        <section className="bg-orange-600 text-white rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-orange-100">Timer Tugas Aktif</p>
            <p className="text-lg font-bold mt-0.5">
              {tasks.find((t) => t.id === activeTimerId)?.title}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-4xl font-extrabold font-mono tabular-nums">
              {formatTimer(secondsLeft)}
            </span>
            <button
              type="button"
              aria-label={running ? 'Jeda timer' : 'Mulai timer'}
              onClick={() => setRunning((v) => !v)}
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 flex items-center justify-center"
            >
              {running ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
            </button>
            <button
              type="button"
              aria-label="Reset timer"
              onClick={() => {
                const task = tasks.find((t) => t.id === activeTimerId);
                setSecondsLeft((task?.timerMinutes || 15) * 60);
                setRunning(false);
              }}
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 flex items-center justify-center"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Tutup timer"
              onClick={() => {
                setRunning(false);
                setActiveTimerId(null);
              }}
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </section>
      )}

      {/* Tasks List */}
      <div className="space-y-3">
        {tasks.map((task) => (
          <div
            key={task.id}
            className={`rounded-3xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
              task.completed
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-white border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => onToggleTask(task.id)}
              className="flex items-start gap-4 text-left flex-1 min-h-[48px]"
            >
              {task.completed ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-8 h-8 text-slate-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p
                  className={`text-lg font-bold leading-snug ${
                    task.completed ? 'line-through text-slate-500' : 'text-slate-900'
                  }`}
                >
                  {task.title}
                </p>
                <p className="mt-1 text-sm text-slate-600 tabular-nums">
                  {task.assigneeName} · Batas jam {task.deadline} · Estimasi {task.timerMinutes} menit
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
              {!task.completed && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTimerId(task.id);
                    setSecondsLeft(task.timerMinutes * 60);
                    setRunning(true);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-orange-50 border border-orange-200 text-orange-800 font-bold text-sm inline-flex items-center gap-1.5"
                >
                  <Clock className="w-4 h-4" />
                  Timer
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                className={`min-h-[44px] px-4 rounded-xl font-bold text-sm ${
                  task.completed
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {task.completed ? 'Selesai' : 'Tandai Beres'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900">Tambah Tugas Prep</h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowAdd(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="prep-title" className="block text-sm font-bold text-slate-700 mb-1">
                  Nama Tugas
                </label>
                <input
                  id="prep-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Marinasi ayam 10kg"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div>
                <label htmlFor="prep-staff" className="block text-sm font-bold text-slate-700 mb-1">
                  Ditugaskan ke
                </label>
                <input
                  id="prep-staff"
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prep-deadline" className="block text-sm font-bold text-slate-700 mb-1">
                    Batas Jam
                  </label>
                  <input
                    id="prep-deadline"
                    type="time"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="prep-timer" className="block text-sm font-bold text-slate-700 mb-1">
                    Timer (Menit)
                  </label>
                  <input
                    id="prep-timer"
                    type="number"
                    min="1"
                    value={timerMinutes}
                    onChange={(e) => setTimerMinutes(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-slate-300 font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
                >
                  Simpan Tugas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
