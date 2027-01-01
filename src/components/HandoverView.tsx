import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ClipboardList,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChecklistPhase,
  HandoverNote,
  HandoverPriority,
  ShiftChecklistItem,
  StaffProfile,
} from '../types/kitchen';
import { getActiveShiftLabel } from '../utils/kitchenLogic';
import { canManageKitchen } from '../utils/pinAuth';
import { getTodayStr } from '../data/seedData';

interface HandoverViewProps {
  user: StaffProfile;
  notes: HandoverNote[];
  checklists: ShiftChecklistItem[];
  onAddNote: (note: Omit<HandoverNote, 'id' | 'createdAtMs'>) => void;
  onUpdateNote: (note: HandoverNote) => void;
  onDeleteNote: (id: string) => void;
  onToggleChecklist: (id: string) => void;
  onAddChecklist: (phase: ChecklistPhase, title: string) => void;
  onUpdateChecklist: (item: ShiftChecklistItem) => void;
  onDeleteChecklist: (id: string) => void;
  onResetChecklists: (phase: ChecklistPhase) => void;
  onCheckAllChecklists?: (phase: ChecklistPhase) => void;
  onShareWa: (message: string) => void;
}

const PRIORITY_STYLE: Record<HandoverPriority, string> = {
  biasa: 'bg-[#def0ff] text-[#0f3766] border-[#b6d8fb] dark:bg-[#162b47] dark:text-[#c7e3ff] dark:border-[#294c78]',
  penting: 'bg-[#ffe8dc] text-[#9a3412] border-[#f9c6aa] dark:bg-[#3d2116] dark:text-[#fdba74] dark:border-[#703d27]',
  darurat: 'bg-[#ffe2ea] text-[#9f1239] border-[#f9b6cb] dark:bg-[#401528] dark:text-[#fda4af] dark:border-[#732f4f]',
};

export const HandoverView: React.FC<HandoverViewProps> = ({
  user,
  notes,
  checklists,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onToggleChecklist,
  onAddChecklist,
  onUpdateChecklist,
  onDeleteChecklist,
  onResetChecklists,
  onCheckAllChecklists,
  onShareWa,
}) => {
  const canEdit = canManageKitchen(user.role);
  const [phase, setPhase] = useState<ChecklistPhase>('buka');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<HandoverNote | null>(null);
  const [noteContent, setNoteContent] = useState('');
  const [notePriority, setNotePriority] = useState<HandoverPriority>('biasa');
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);

  const [newCheckTitle, setNewCheckTitle] = useState('');
  const [editingCheck, setEditingCheck] = useState<ShiftChecklistItem | null>(null);
  const [confirmDeleteCheckId, setConfirmDeleteCheckId] = useState<string | null>(null);

  useEffect(() => {
    if (!showNoteModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNoteModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNoteModal]);

  const phaseItems = checklists.filter((c) => c.phase === phase);
  const doneCount = phaseItems.filter((c) => c.checked).length;
  const pct = phaseItems.length > 0 ? Math.round((doneCount / phaseItems.length) * 100) : 0;

  const openAddNote = () => {
    setEditingNote(null);
    setNoteContent('');
    setNotePriority('biasa');
    setShowNoteModal(true);
  };

  const openEditNote = (note: HandoverNote) => {
    setEditingNote(note);
    setNoteContent(note.content);
    setNotePriority(note.priority);
    setShowNoteModal(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    if (editingNote) {
      onUpdateNote({ ...editingNote, content: noteContent.trim(), priority: notePriority });
    } else {
      const shift = getActiveShiftLabel(new Date().getHours());
      onAddNote({
        date: getTodayStr(),
        shiftName: `${shift.name} ${shift.range}`,
        authorName: user.name,
        authorRole: user.role,
        priority: notePriority,
        content: noteContent.trim(),
      });
    }
    setShowNoteModal(false);
  };

  const handleCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckTitle.trim()) return;
    if (editingCheck) {
      onUpdateChecklist({ ...editingCheck, title: newCheckTitle.trim() });
      setEditingCheck(null);
    } else {
      onAddChecklist(phase, newCheckTitle.trim());
    }
    setNewCheckTitle('');
  };

  const buildHandoverWaText = () => {
    const today = getTodayStr();
    const noteLines = notes.slice(0, 5).map((n, i) => `${i + 1}. [${n.priority.toUpperCase()}] ${n.content} — ${n.authorName}`);
    const bukaDone = checklists.filter((c) => c.phase === 'buka' && c.checked).length;
    const bukaTotal = checklists.filter((c) => c.phase === 'buka').length;
    const tutupDone = checklists.filter((c) => c.phase === 'tutup' && c.checked).length;
    const tutupTotal = checklists.filter((c) => c.phase === 'tutup').length;
    return `*SERAH TERIMA SHIFT (${today})*\n\n• Checklist Buka: ${bukaDone}/${bukaTotal}\n• Checklist Tutup: ${tutupDone}/${tutupTotal}\n\n*Catatan Penting:*\n${noteLines.join('\n') || 'Belum ada catatan.'}\n\nDari: ${user.name}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff] tracking-tight flex items-center gap-3">
            <ClipboardList className="w-8 h-8 text-[#059669] dark:text-[#6ee7b7] shrink-0" />
            <span>Serah Terima & Checklist</span>
          </h1>
          <p className="text-base text-[#5e527a] dark:text-[#b9afd4] mt-1">
            Biar shift berikutnya auto nyambung & nggak ada yang kelewat pas buka/tutup dapur
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onShareWa(buildHandoverWaText())}
            className="min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#059669] to-[#10b981] hover:brightness-105 text-white font-bold text-sm inline-flex items-center gap-2 shadow-md shadow-[#10b981]/20"
          >
            <MessageCircle className="w-5 h-5" />
            Share ke WA
          </button>
          <button
            type="button"
            onClick={openAddNote}
            className="min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:brightness-105 text-white font-bold text-sm inline-flex items-center gap-2 shadow-md shadow-[#7c3aed]/20"
          >
            <Plus className="w-5 h-5" />
            Tulis Catatan Shift
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Checklists */}
        <section className="xl:col-span-6 y2k-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5 bg-[#f2ecff] dark:bg-[#221b38] p-1 rounded-2xl border border-[#e3dbf5] dark:border-[#342a54]">
              <button
                type="button"
                onClick={() => setPhase('buka')}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition ${
                  phase === 'buka'
                    ? 'bg-gradient-to-r from-[#059669] to-[#10b981] text-white'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Buka Dapur
              </button>
              <button
                type="button"
                onClick={() => setPhase('tutup')}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition ${
                  phase === 'tutup'
                    ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white'
                    : 'text-[#5e527a] dark:text-[#b9afd4]'
                }`}
              >
                Tutup Dapur
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {onCheckAllChecklists && (
                <button
                  type="button"
                  onClick={() => onCheckAllChecklists(phase)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#ddf8ee] dark:bg-[#0e352b] text-[#047857] dark:text-[#6ee7b7] text-xs font-bold inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Centang Semua
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onResetChecklists(phase)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#ffe8dc] dark:bg-[#3d2116] text-[#9a3412] dark:text-[#fdba74] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Harian
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between">
              <p className="text-sm font-bold text-[#5e527a] dark:text-[#b9afd4]">
                Progress {phase === 'buka' ? 'Buka Dapur' : 'Tutup Dapur'}
              </p>
              <p className="font-mono text-xl font-extrabold text-[#059669] dark:text-[#6ee7b7] tabular-nums">
                {doneCount}/{phaseItems.length} ({pct}%)
              </p>
            </div>
            <div className="mt-2 h-3 rounded-full bg-[#f2ecff] dark:bg-[#221b38] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#7c3aed] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            {phaseItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 flex items-start justify-between gap-3 transition ${
                  item.checked
                    ? 'bg-[#ddf8ee]/80 dark:bg-[#0e352b]/75 border-[#a9e8cf] dark:border-[#1f6b56]'
                    : 'bg-white dark:bg-[#140f24] border-[#e3dbf5] dark:border-[#342a54]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleChecklist(item.id)}
                  className="flex items-start gap-3 text-left flex-1 min-h-[36px]"
                >
                  {item.checked ? (
                    <CheckCircle2 className="w-6 h-6 text-[#059669] dark:text-[#6ee7b7] shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-6 h-6 text-[#9b8ec2] dark:text-[#6f6196] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p
                      className={`text-sm sm:text-base font-semibold ${
                        item.checked
                          ? 'line-through text-[#4d6f62] dark:text-[#8ec4b0]'
                          : 'text-[#1f1735] dark:text-[#f5f2ff]'
                      }`}
                    >
                      {item.title}
                    </p>
                    {item.checked && item.checkedBy && (
                      <p className="text-xs text-[#065f46] dark:text-[#a7f3d0] mt-0.5">
                        ✓ {item.checkedBy} · {item.checkedAt}
                      </p>
                    )}
                  </div>
                </button>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => {
                        setEditingCheck(item);
                        setNewCheckTitle(item.title);
                      }}
                      className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[#f2ecff] dark:hover:bg-[#2a2146] text-[#5e527a] dark:text-[#c9bfe2] flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteCheckId === item.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteChecklist(item.id);
                          setConfirmDeleteCheckId(null);
                        }}
                        className="min-h-[34px] px-2 rounded-lg bg-[#e11d48] text-white text-xs font-bold"
                      >
                        Hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Hapus ${item.title}`}
                        onClick={() => setConfirmDeleteCheckId(item.id)}
                        className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[#ffe2ea] dark:hover:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {canEdit && (
            <form onSubmit={handleCheckSubmit} className="flex gap-2 pt-2 border-t border-[#f2ecff] dark:border-[#2a2146]">
              <input
                value={newCheckTitle}
                onChange={(e) => setNewCheckTitle(e.target.value)}
                placeholder={editingCheck ? 'Ubah teks checklist...' : 'Tambah item checklist baru...'}
                className="flex-1 min-h-[44px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] px-3 text-sm"
              />
              {editingCheck && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCheck(null);
                    setNewCheckTitle('');
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-[#dfd7f2] dark:border-[#342a54] text-xs font-bold"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#1f1735] dark:bg-[#f5f2ff] text-white dark:text-[#1f1735] font-bold text-sm"
              >
                {editingCheck ? 'Simpan' : 'Tambah'}
              </button>
            </form>
          )}
        </section>

        {/* Handover Notes */}
        <section className="xl:col-span-6 space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
            Log Catatan Antar Shift ({notes.length})
          </h2>
          {notes.length === 0 ? (
            <div className="y2k-card p-10 text-center text-[#6b5f87] dark:text-[#9f93be]">
              Belum ada catatan serah terima nih. Klik Tulis Catatan Shift di atas ya!
            </div>
          ) : (
            notes.map((n) => {
              const timeStr = new Date(n.createdAtMs).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              });
              const canModify = canEdit || n.authorName === user.name;
              return (
                <article key={n.id} className="y2k-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block text-xs font-bold uppercase px-2.5 py-0.5 rounded-lg border ${PRIORITY_STYLE[n.priority]}`}
                      >
                        {n.priority}
                      </span>
                      <p className="text-sm font-bold text-[#1f1735] dark:text-[#f5f2ff] mt-1.5">
                        {n.authorName} · <span className="font-normal text-[#6b5f87] dark:text-[#9f93be]">{n.shiftName} ({timeStr})</span>
                      </p>
                    </div>
                    {canModify && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Edit catatan"
                          onClick={() => openEditNote(n)}
                          className="min-h-[36px] min-w-[36px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#221b38] text-[#473b66] dark:text-[#c9bfe2] flex items-center justify-center"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDeleteNoteId === n.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteNote(n.id);
                              setConfirmDeleteNoteId(null);
                            }}
                            className="min-h-[36px] px-2.5 rounded-xl bg-[#e11d48] text-white text-xs font-bold"
                          >
                            Yakin?
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label="Hapus catatan"
                            onClick={() => setConfirmDeleteNoteId(n.id)}
                            className="min-h-[36px] min-w-[36px] rounded-xl bg-[#ffe2ea] dark:bg-[#401528] text-[#be123c] dark:text-[#fda4af] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <p className="text-base text-[#1f1735] dark:text-[#f5f2ff] leading-relaxed whitespace-pre-wrap">
                    {n.content}
                  </p>
                </article>
              );
            })
          )}
        </section>
      </div>

      {showNoteModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNoteModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18112b]/55 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#1a142d] rounded-3xl border border-[#e3dbf5] dark:border-[#342a54] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
                {editingNote ? 'Edit Catatan Shift' : 'Catatan Serah Terima'}
              </h2>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setShowNoteModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#f3eeff] dark:hover:bg-[#2a2146] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveNote} className="mt-4 space-y-4">
              <div>
                <p className="text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1.5">
                  Prioritas
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['biasa', 'penting', 'darurat'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNotePriority(p)}
                      className={`min-h-[42px] rounded-xl border text-xs font-bold capitalize ${
                        notePriority === p
                          ? 'bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white border-transparent'
                          : 'bg-[#f7f4ff] dark:bg-[#221b38] border-[#dfd7f2] dark:border-[#342a54] text-[#473b66] dark:text-[#c9bfe2]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label
                  htmlFor="hn-content"
                  className="block text-sm font-bold text-[#473b66] dark:text-[#c9bfe2] mb-1"
                >
                  Isi Catatan buat Shift Berikutnya
                </label>
                <textarea
                  id="hn-content"
                  required
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Contoh: Gas cadangan tinggal 1, chiller kanan agak berembun, cabai wajib dipakai duluan..."
                  className="w-full rounded-xl border border-[#dfd7f2] dark:border-[#342a54] bg-white dark:bg-[#140f24] text-[#1f1735] dark:text-[#f5f2ff] p-3 text-base"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="flex-1 min-h-[50px] rounded-xl border border-[#dfd7f2] dark:border-[#342a54] font-bold text-[#473b66] dark:text-[#c9bfe2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] text-white font-bold"
                >
                  Simpan Catatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
