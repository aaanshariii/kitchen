import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { PrepTask, StaffProfile } from '../types/kitchen';
import { canManageKitchen } from '../utils/pinAuth';
import { getTodayStr } from '../data/seedData';

interface PrepListViewProps {
  user: StaffProfile;
  tasks: PrepTask[];
  staffNames?: string[];
  onToggleTask: (id: string) => void;
  onAddTask: (task: PrepTask) => void;
  onUpdateTask: (task: PrepTask) => void;
  onDeleteTask: (id: string) => void;
  onBulkSetCompleted?: (ids: string[], completed: boolean) => void;
  onBulkDeleteTasks?: (ids: string[]) => void;
}

export const PrepListView: React.FC<PrepListViewProps> = ({
  user,
  tasks,
  staffNames = [],
  onToggleTask,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onBulkSetCompleted,
  onBulkDeleteTasks,
}) => {
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [title, setTitle] = useState('');
  const [assigneeName, setAssigneeName] = useState(staffNames[0] || 'Budi Santoso');
  const [deadline, setDeadline] = useState('10:00');
  const [timerMinutes, setTimerMinutes] = useState('30');
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [running, setRunning] = useState(false);

  const canManage = canManageKitchen(user.role);

  useEffect(() => {
    if (!showEditor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowEditor(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showEditor]);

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

  const openAddModal = () => {
    setEditingId(null);
    setTitle('');
    setAssigneeName(staffNames[0] || user.name);
    setDeadline('10:00');
    setTimerMinutes('30');
    setShowEditor(true);
  };

  const openEditModal = (task: PrepTask) => {
    setEditingId(task.id);
    setTitle(task.title);
    setAssigneeName(task.assigneeName);
    setDeadline(task.deadline);
    setTimerMinutes(String(task.timerMinutes));
    setShowEditor(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    const payload: PrepTask = {
      id: editingId || `prep-${Date.now()}`,
      title: title.trim(),
      assigneeName: assigneeName.trim() || user.name,
      deadline,
      completed: existing ? existing.completed : false,
      timerMinutes: Math.max(1, parseInt(timerMinutes, 10) || 15),
      updatedAt: getTodayStr(),
    };
    if (editingId) {
      onUpdateTask(payload);
    } else {
      onAddTask(payload);
    }
    setShowEditor(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight">
            Prep List Harian
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Centang tugas yang kelar biar Head Chef auto tau progress live
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#ea580c] to-[#f97316] hover:brightness-105 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2 transition shadow-md shadow-[#f97316]/25"
          >
            <Plus className="w-5 h-5" />
            <span>Tambah Misi Prep</span>
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <section className="rounded-3xl bg-gradient-to-br from-[#ffe8dc] to-[#ffd4be] dark:from-[#3d2116] dark:to-[#4d2a1b] border border-[#f9c6aa] dark:border-[#703d27] p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#9a3412] dark:text-[#fdba74]">
              Progress Gaspol Dapur
            </p>
            <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#fff5ee] tabular-nums mt-1">
              {doneCount} / {tasks.length} kelar
            </p>
          </div>
          <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#c2410c] dark:text-[#fed7aa] tabular-nums">
            {pct}%
          </p>
        </div>
        <div className="mt-4 h-4 w-full rounded-full bg-white/70 dark:bg-[#2a160e] overflow-hidden border border-[#f5c0a3] dark:border-[#633622]">
          <div
            className="h-full bg-gradient-to-r from-[#f97316] via-[#ec4899] to-[#7c3aed] rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      {/* Active Task Timer */}
      {activeTimerId && (
        <section className="rounded-3xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-lg shadow-[#7c3aed]/25">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#e4d8ff]">
              Timer Lagi Jalan
            </p>
            <p className="font-display text-lg sm:text-xl font-bold mt-0.5">
              {tasks.find((t) => t.id === activeTimerId)?.title}
            </p>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums">
              {formatTimer(secondsLeft)}
            </span>
            <button
              type="button"
              aria-label={running ? 'Jeda timer' : 'Mulai timer'}
              onClick={() => setRunning((v) => !v)}
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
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
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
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
              className="w-12 h-12 rounded-2xl bg-white/20 hover:bg-white/30 flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </section>
      )}

      {/* Bulk Actions Toolbar */}
      {tasks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#4c3e6b] dark:text-[#c7bce0] cursor-pointer">
            <input
              type="checkbox"
              checked={tasks.length > 0 && tasks.every((t) => selectedIds.includes(t.id))}
              onChange={(e) => {
                setSelectedIds(e.target.checked ? tasks.map((t) => t.id) : []);
                setConfirmBulkDelete(false);
              }}
              className="w-4 h-4 accent-[#5b2eff]"
            />
            Pilih semua ({selectedIds.length}/{tasks.length})
          </label>
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {onBulkSetCompleted && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onBulkSetCompleted(selectedIds, true);
                      setSelectedIds([]);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-[#059669] text-white text-xs font-bold"
                  >
                    Tandai Kelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onBulkSetCompleted(selectedIds, false);
                      setSelectedIds([]);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#1a142d] border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold"
                  >
                    Buka Lagi
                  </button>
                </>
              )}
              {canManage && onBulkDeleteTasks && (
                confirmBulkDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      onBulkDeleteTasks(selectedIds);
                      setSelectedIds([]);
                      setConfirmBulkDelete(false);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-[#e11d48] text-white text-xs font-bold"
                  >
                    Yakin Hapus {selectedIds.length}?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(true)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] text-xs font-bold"
                  >
                    Hapus Terpilih
                  </button>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* Tasks List */}
      <div className="space-y-3">
        {tasks.map((task) => {
          const isConfirming = confirmDeleteId === task.id;
          const isSelected = selectedIds.includes(task.id);
          return (
            <div
              key={task.id}
              className={`rounded-3xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                task.completed
                  ? 'bg-gradient-to-r from-[#ddf8ee]/90 to-[#cef5e6]/90 dark:from-[#0e352b]/80 dark:to-[#134639]/80 border-[#a9e8cf] dark:border-[#1f6b56]'
                  : 'y2k-card'
              }`}
            >
              <div className="flex items-start gap-3 flex-1">
                <input
                  type="checkbox"
                  aria-label={`Pilih misi ${task.title}`}
                  checked={isSelected}
                  onChange={(e) => {
                    setSelectedIds((prev) =>
                      e.target.checked ? [...prev, task.id] : prev.filter((id) => id !== task.id)
                    );
                    setConfirmBulkDelete(false);
                  }}
                  className="w-4 h-4 accent-[#5b2eff] mt-2 shrink-0"
                />
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="flex items-start gap-4 text-left flex-1 min-h-[48px]"
                >
                  {task.completed ? (
                  <CheckCircle2 className="w-8 h-8 text-[#059669] dark:text-[#6ee7b7] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-8 h-8 text-[#9b8ec2] dark:text-[#6f6196] shrink-0 mt-0.5" />
                )}
                <div>
                  <p
                    className={`font-display text-lg font-bold leading-snug ${
                      task.completed
                        ? 'line-through text-[#4d6f62] dark:text-[#8ec4b0]'
                        : 'text-[#1f1735] dark:text-[#f5f2ff]'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-1 text-sm text-[#5e527a] dark:text-[#b9afd4] tabular-nums">
                    {task.assigneeName} · Deadline {task.deadline} · Estimasi {task.timerMinutes}{' '}
                    mnt
                  </p>
                </div>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-12 sm:pl-0">
                {!task.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTimerId(task.id);
                      setSecondsLeft(task.timerMinutes * 60);
                      setRunning(true);
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#ffe8dc] dark:bg-[#3d2116] border border-[#f9c6aa] dark:border-[#703d27] text-[#9a3412] dark:text-[#fdba74] font-bold text-sm inline-flex items-center gap-1.5 hover:brightness-95 transition"
                  >
                    <Clock className="w-4 h-4" />
                    Timer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className={`min-h-[42px] px-4 rounded-xl font-bold text-sm transition ${
                    task.completed
                      ? 'bg-[#059669] hover:bg-[#047857] text-white'
                      : 'bg-[#1f1735] dark:bg-[#f5f2ff] hover:opacity-90 text-white dark:text-[#1f1735]'
                  }`}
                >
                  {task.completed ? 'Kelar' : 'Beresin!'}
                </button>
                {canManage && (
                  <>
                    <button
                      type="button"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => openEditModal(task)}
                      className="w-10 h-10 rounded-xl bg-[#eee4ff] dark:bg-[#2b1d4a] text-[#5b2eff] dark:text-[#c4b5fd] flex items-center justify-center"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (activeTimerId === task.id) {
                              setRunning(false);
                              setActiveTimerId(null);
                            }
                            onDeleteTask(task.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-[#be123c] text-white text-xs font-bold"
                        >
                          Hapus!
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[40px] px-2.5 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold text-[#5e527a] dark:text-[#b9afd4]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Hapus ${task.title}`}
                        onClick={() => setConfirmDeleteId(task.id)}
                        className="w-10 h-10 rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
        {tasks.length === 0 && (
          <div className="y2k-card p-10 text-center text-[#6b5f87] dark:text-[#9f93be]">
            Belum ada misi prep hari ini.
          </div>
        )}
      </div>

      {showEditor && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEditor(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingId ? 'Edit Misi Prep' : 'Tambah Misi Prep'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowEditor(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="prep-title"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Nama Misi / Tugas
                </label>
                <input
                  id="prep-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Marinasi ayam 10kg"
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="prep-staff"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  PIC / Kru yang Ngerjain
                </label>
                <input
                  id="prep-staff"
                  list="prep-staff-list"
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                />
                {staffNames.length > 0 && (
                  <datalist id="prep-staff-list">
                    {staffNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prep-deadline"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Deadline Jam
                  </label>
                  <input
                    id="prep-deadline"
                    type="time"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prep-timer"
                    className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                  >
                    Timer (Menit)
                  </label>
                  <input
                    id="prep-timer"
                    type="number"
                    min="1"
                    value={timerMinutes}
                    onChange={(e) => setTimerMinutes(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3.5 text-base"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#ea580c] to-[#f97316] hover:brightness-105 text-white font-bold"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Misi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
