'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useItems } from '@/lib/store/ItemContext';
import Link from 'next/link';
import { resolveReturnPreset, returnLabel, type ReturnPreset } from '@/lib/utils/schedule';
import { suggestCapture, captureSummary, type CaptureKind } from '@/lib/utils/captureSuggestions';
import { prepareCaptureDraft } from '@/lib/utils/prepareCaptureDraft';
import { MAX_TASK_CHECKLIST_ENTRIES, type TaskChecklistEntry } from '@/lib/utils/taskChecklist';
import {
  X,
  Link2,
  Check,
  AlertCircle,
  Loader2,
  Paperclip,
  FileText,
  ImageIcon,
  PlayCircle,
  Music2,
  UploadCloud,
  CheckSquare,
  ListTodo,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Calendar,
  Clock,
  Tag,
  Plus,
  Sparkles,
} from 'lucide-react';

interface QuickCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFiles?: File[];
  browseFiles?: boolean;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

const PRESET_OPTIONS: { key: ReturnPreset; label: string }[] = [
  { key: 'laterToday', label: 'Later Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'weekend', label: 'Weekend' },
  { key: 'someday', label: 'Someday' },
  { key: 'now', label: 'Now' },
];

const SUGGESTED_TAGS = ['Work', 'Reading', 'Personal', 'Finance', 'Inspiration', 'Urgent'];

export function QuickCaptureModal({
  isOpen,
  onClose,
  initialFiles,
  browseFiles = false,
}: QuickCaptureModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [returnAt, setReturnAt] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<ReturnPreset | 'custom' | 'auto'>('auto');
  const [customDateTime, setCustomDateTime] = useState<string>('');
  const [isCustomOpen, setIsCustomOpen] = useState(false);

  const [kind, setKind] = useState<CaptureKind>('link');
  const [taskMode, setTaskMode] = useState<'single' | 'checklist'>('single');
  const [taskEntries, setTaskEntries] = useState<TaskChecklistEntry[]>([
    { id: 'draft-a', title: '', done: false },
    { id: 'draft-b', title: '', done: false },
  ]);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const { saveItem } = useItems();
  const [content, setContent] = useState('');
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagsTouched, setTagsTouched] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');
  const [showAddTag, setShowAddTag] = useState(false);

  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const suggestion = useMemo(
    () => suggestCapture(
      kind === 'task'
        ? [titleOverride, content, ...(taskMode === 'checklist' ? taskEntries.map(entry => entry.title) : [])].filter(Boolean).join('\n')
        : content,
      kind,
      files.map(file => file.name),
    ),
    [content, kind, titleOverride, taskMode, taskEntries, files]
  );
  const effectiveReturnAt = activePreset === 'auto' ? suggestion.returnAt : returnAt;
  const effectiveTitle = titleOverride ?? suggestion.title;
  const effectiveTags = tagsTouched ? selectedTags : suggestion.tags;
  const contentSummary = kind === 'task' && taskMode === 'checklist'
    ? `${taskEntries.filter(entry => entry.title.trim()).length} tasks · ${titleOverride?.trim() || 'Untitled group'}`
    : captureSummary(
      kind === 'task' ? [titleOverride?.trim(), content.trim()].filter(Boolean).join(' — ')
        : kind === 'note' && titleOverride?.trim() ? [titleOverride.trim(), content.trim()].filter(Boolean).join(' — ')
        : content,
      files.map(file => file.name)
    );
  const preparedDraft = prepareCaptureDraft({
    kind, content, title: titleOverride, suggestedTitle: suggestion.title,
    fileCount: files.length,
    taskChecklist: kind === 'task' && taskMode === 'checklist' ? taskEntries : undefined,
  });

  // Initialize on modal open
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setContent('');
      setTitleOverride(null);
      setTaskMode('single');
      setTaskEntries([
        { id: crypto.randomUUID(), title: '', done: false },
        { id: crypto.randomUUID(), title: '', done: false },
      ]);
      setFiles(initialFiles || []);
      setReturnAt(null);
      setActivePreset('auto');
      setIsCustomOpen(false);
      setCustomDateTime('');
      setSelectedTags([]);
      setTagsTouched(false);
      setCustomTagInput('');
      setShowAddTag(false);

      const hasFiles = Boolean(initialFiles && initialFiles.length > 0);
      setKind(hasFiles ? 'file' : 'link');
      setDuplicateId(null);
      setIsDragging(false);
      setError(null);
      setSuccess(false);
      setSaving(false);

      if (browseFiles) {
        setTimeout(() => fileInputRef.current?.click(), 50);
      }
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [isOpen, initialFiles, browseFiles]);

  // Global keyboard shortcuts (Escape to close, Cmd/Ctrl+Enter to save)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // The selected capture type is explicit: typing or pasting won't change a
  // Task into a Note, or a Note into a Link.
  const handleContentChange = (text: string) => setContent(text);

  const selectKind = (next: CaptureKind) => {
    setKind(next);
    setError(null);
    if (next === 'file') fileInputRef.current?.click();
  };

  if (!isOpen) return null;

  const handleFilesSelected = (newFiles: FileList | File[]) => {
    const arr = Array.from(newFiles);
    if (arr.length === 0) return;
    setFiles((prev) => [...prev, ...arr]);
    if (kind !== 'task' && kind !== 'note') setKind('file');
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0 && kind === 'file') {
        setKind(content.trim().startsWith('http') ? 'link' : 'note');
      }
      return next;
    });
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (e.clipboardData.files && e.clipboardData.files.length > 0) {
      e.preventDefault();
      handleFilesSelected(e.clipboardData.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files);
    }
  };

  const handlePresetSelect = (presetKey: ReturnPreset) => {
    setActivePreset(presetKey);
    setIsCustomOpen(false);
    setError(null);
    setReturnAt(resolveReturnPreset(presetKey));
  };

  const handleCustomDateSubmit = (dateTimeString: string) => {
    setCustomDateTime(dateTimeString);
    setActivePreset('custom');
    if (!dateTimeString) {
      setReturnAt(null);
      setError('Choose a future return time, or pick a preset.');
      return;
    }
    const date = new Date(dateTimeString);
    if (!Number.isFinite(date.getTime()) || date <= new Date()) {
      setReturnAt(null);
      setError('Choose a future return time, or select Now.');
      return;
    }
    setError(null);
    setReturnAt(date.toISOString());
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(effectiveTags.includes(tag)
      ? effectiveTags.filter(t => t !== tag)
      : [...effectiveTags, tag]);
    setTagsTouched(true);
  };

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim().replace(/^#/, '');
    if (trimmed && !effectiveTags.includes(trimmed)) {
      setSelectedTags([...effectiveTags, trimmed]);
      setTagsTouched(true);
      setCustomTagInput('');
      setShowAddTag(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving || success) return;
    if (!preparedDraft) {
      setError(kind === 'task' && taskMode === 'checklist'
        ? 'Add a group title and at least two named tasks.'
        : kind === 'task' ? 'Give your task an action title.'
        : kind === 'note' ? 'Write a note before saving.'
        : 'Add a link, some text, or an attachment to save.');
      return;
    }
    if (activePreset === 'custom' && !returnAt) {
      setError('Choose a valid return time or select an automatic suggestion.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const id = crypto.randomUUID();
      const item = await saveItem(preparedDraft.value, {
        id,
        files,
        returnAt: effectiveReturnAt,
        type: preparedDraft.type,
        title: preparedDraft.title,
        tags: effectiveTags,
        taskChecklist: preparedDraft.taskChecklist,
      });

      if (item.id !== id) {
        setDuplicateId(item.id);
        setSaving(false);
        setError('This item is already in LaterBox.');
        return;
      }

      // Trigger celebratory slide-up green card animation!
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 950);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not save this item. Try again.');
      setSaving(false);
    }
  };

  const hasSubmitData = Boolean(preparedDraft);

  const steps = [
    { id: 1 as const, label: 'Capture' },
    { id: 2 as const, label: 'Schedule' },
    { id: 3 as const, label: 'Details' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs transition-all duration-300 animate-in fade-in"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={onClose}
    >
      {/* Signature One Shortcut Away Card Container */}
      <div
        className={`relative w-full max-w-[560px] max-h-[calc(100dvh-2rem)] flex flex-col rounded-[28px] sm:rounded-[34px] bg-[var(--card)] text-[var(--foreground)] border-2 border-[var(--border)] shadow-[0_24px_70px_rgba(0,0,0,0.24),0_8px_28px_color-mix(in_srgb,var(--accent)_35%,transparent)] overflow-hidden transition-all duration-200 ${
          isDragging ? 'ring-4 ring-[var(--accent)]/40 bg-[var(--subtle)]' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />

        {/* Top Header: Step Indicators & Close Button */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {steps.map((s) => {
              const isActive = step === s.id;
              const isPast = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  disabled={saving || success}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer select-none ${
                    isActive
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                      : isPast
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95'
                      : 'bg-[var(--subtle)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[color-mix(in_srgb,var(--accent)_16%,var(--subtle))]'
                  }`}
                >
                  <span className="opacity-70">{s.id}.</span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving || success}
            className="p-1.5 text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--subtle)] rounded-full transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Duplicate Item Notice */}
        {duplicateId && (
          <div className="mx-6 mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-900">
            <span>This item already exists in your LaterBox.</span>
            <Link
              href={`/item/${duplicateId}`}
              onClick={onClose}
              className="font-bold underline hover:text-black"
            >
              View & Reschedule
            </Link>
          </div>
        )}

        {/* Modal Body: Multi-Step Staging */}
        <div className="p-6 sm:p-7 min-h-0 overflow-y-auto flex-1 flex flex-col justify-between">
          {/* STEP 1: CAPTURE — explicit type-specific creation */} 
          {step === 1 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.15em] text-[var(--muted)]">
                  What are you saving?
                </p>
                <div role="group" aria-label="Choose item type" className="mt-3 grid grid-cols-4 gap-2">
                  {([
                    { id: 'link', label: 'Link', icon: Link2 },
                    { id: 'note', label: 'Note', icon: FileText },
                    { id: 'task', label: 'Task', icon: CheckSquare },
                    { id: 'file', label: 'File', icon: Paperclip },
                  ] as const).map(type => {
                    const Icon = type.icon;
                    const active = kind === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        aria-pressed={active}
                        disabled={saving || success}
                        onClick={() => selectKind(type.id)}
                        className={`flex min-h-[74px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-bold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm'
                            : 'border-[var(--border)] bg-[var(--subtle)] text-[var(--muted)] hover:border-[var(--accent)] hover:bg-[color-mix(in_srgb,var(--accent)_14%,var(--subtle))] hover:text-[var(--foreground)]'
                        }`}
                      >
                        <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
                        <span>{type.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(kind === 'task' || kind === 'note') && (
                <div className={`flex items-start gap-3 rounded-2xl border p-4 ${
                  kind === 'task'
                    ? 'border-[color-mix(in_srgb,var(--accent)_52%,transparent)] bg-[color-mix(in_srgb,var(--accent)_16%,var(--subtle))]'
                    : 'border-[var(--border)] bg-[var(--subtle)]'
                }`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    kind === 'task'
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)]'
                  }`}>
                    {kind === 'task' ? <CheckSquare className="h-5 w-5" aria-hidden="true" /> : <FileText className="h-5 w-5" aria-hidden="true" />}
                  </span>
                  <div>
                    <h3 className="text-sm font-black text-[var(--foreground)]">{kind === 'task' ? 'A task to complete' : 'A note to remember'}</h3>
                    <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                      {kind === 'task'
                        ? taskMode === 'checklist'
                          ? 'Give related tasks one home. Check them off individually, and the group finishes together.'
                          : 'Write an action you need to do. Schedule when it should come back, then mark it done.'
                        : 'Capture thoughts, ideas, or information. Notes stay available for reference, without needing a deadline.'}
                    </p>
                  </div>
                </div>
              )}

              {kind === 'task' && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-1.5" role="group" aria-label="Task format">
                  <button type="button" aria-pressed={taskMode === 'single'}
                    disabled={saving || success}
                    onClick={() => { setTaskMode('single'); setError(null); }}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-colors cursor-pointer ${
                      taskMode === 'single' ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm' : 'text-[var(--muted)] hover:bg-[var(--card)]/70 hover:text-[var(--foreground)]'
                    }`}>
                    <CheckSquare className="h-4 w-4" aria-hidden="true" /> Single task
                  </button>
                  <button type="button" aria-pressed={taskMode === 'checklist'}
                    disabled={saving || success}
                    onClick={() => { setTaskMode('checklist'); setError(null); }}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition-colors cursor-pointer ${
                      taskMode === 'checklist' ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-sm' : 'text-[var(--muted)] hover:bg-[var(--card)]/70 hover:text-[var(--foreground)]'
                    }`}>
                    <ListTodo className="h-4 w-4" aria-hidden="true" /> Task checklist
                  </button>
                </div>
              )}

              {kind === 'task' && (
                <label className="block space-y-2">
                  <span className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)]">
                    <CheckSquare className="h-4 w-4 text-[color-mix(in_srgb,var(--accent)_52%,var(--foreground)_48%)]" aria-hidden="true" />
                    {taskMode === 'checklist' ? 'Group title' : 'Task name'} <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    maxLength={200}
                    required
                    value={titleOverride ?? ''}
                    onChange={event => setTitleOverride(event.target.value)}
                    placeholder={taskMode === 'checklist' ? 'e.g. Launch my portfolio' : 'e.g. Finish the project presentation'}
                    disabled={saving || success}
                    className="w-full rounded-2xl border border-[var(--border)] bg-[var(--field)] px-4 py-3.5 text-base font-bold text-[var(--foreground)] outline-none transition-colors placeholder:font-medium placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/60"
                  />
                </label>
              )}

              {kind === 'task' && taskMode === 'checklist' && (
                <section aria-label="Tasks in this group" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-black text-[var(--foreground)]">Checklist items</h3>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">One named action per row · minimum 2</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-foreground)]">
                      {taskEntries.length} tasks
                    </span>
                  </div>
                  <div className="space-y-2">
                    {taskEntries.map((entry, index) => (
                      <div key={entry.id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--field)] px-2 py-1.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--accent)_28%,var(--subtle))] text-[11px] font-black text-[var(--foreground)]">
                          {index + 1}
                        </span>
                        <label className="min-w-0 flex-1">
                          <span className="sr-only">Task {index + 1}</span>
                          <input
                            type="text"
                            value={entry.title}
                            maxLength={200}
                            disabled={saving || success}
                            placeholder={['Research the topic', 'Write the first draft', 'Review and publish'][index] || `Task ${index + 1}`}
                            onChange={event => setTaskEntries(previous => previous.map(row =>
                              row.id === entry.id ? { ...row, title: event.target.value } : row
                            ))}
                            onKeyDown={event => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                if (taskEntries.length < MAX_TASK_CHECKLIST_ENTRIES) {
                                  setTaskEntries(previous => [...previous, { id: crypto.randomUUID(), title: '', done: false }]);
                                }
                              }
                            }}
                            className="w-full bg-transparent px-1 py-2 text-sm font-semibold text-[var(--foreground)] outline-none placeholder:font-normal placeholder:text-[var(--muted)]/70"
                          />
                        </label>
                        <button
                          type="button"
                          aria-label={`Remove task ${index + 1}`}
                          title="Remove task"
                          disabled={taskEntries.length <= 2 || saving || success}
                          onClick={() => setTaskEntries(previous => previous.filter(row => row.id !== entry.id))}
                          className="rounded-lg p-2 text-[var(--muted)] transition-colors hover:bg-rose-500/15 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-25 focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={taskEntries.length >= MAX_TASK_CHECKLIST_ENTRIES || saving || success}
                    onClick={() => setTaskEntries(previous => [...previous, { id: crypto.randomUUID(), title: '', done: false }])}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_24%,var(--card))] px-4 text-xs font-black text-[var(--foreground)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" /> Add another task
                  </button>
                  {!preparedDraft && (
                    <p className="text-[11px] font-medium text-[var(--muted)]">
                      Give this group a title and fill in at least two tasks to continue.
                    </p>
                  )}
                </section>
              )}

              {kind === 'note' && (
                <label className="block space-y-2">
                  <span className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)]">Note title <span className="font-normal text-[var(--muted)]">(optional)</span></span>
                  <input
                    type="text"
                    maxLength={200}
                    value={titleOverride ?? ''}
                    onChange={event => setTitleOverride(event.target.value)}
                    placeholder="Give your note a name"
                    disabled={saving || success}
                    className="w-full rounded-2xl border border-[var(--border)] bg-[var(--field)] px-4 py-3 text-sm font-semibold text-[var(--foreground)] outline-none placeholder:font-medium placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/60"
                  />
                </label>
              )}

              <label className="block space-y-2">
                <span className="flex items-center justify-between text-xs font-bold text-[var(--foreground)]">
                  <span>
                    {kind === 'task' ? (taskMode === 'checklist' ? 'Group description' : 'Task details') : kind === 'note' ? 'Write your note' : kind === 'file' ? 'Add a description' : 'Link or URL'}
                    {kind === 'task' || kind === 'file' ? <span className="ml-1 font-normal text-[var(--muted)]">(optional)</span> : null}
                    {kind === 'note' ? <span className="ml-1 text-red-500">*</span> : null}
                  </span>
                  {kind === 'note' && <span className="text-[10px] font-medium text-[var(--muted)]">Plain text</span>}
                </span>
                <textarea
                  ref={textareaRef}
                  disabled={saving || success}
                  rows={kind === 'note' ? 6 : kind === 'task' ? 3 : 4}
                  value={content}
                  onChange={event => handleContentChange(event.target.value)}
                  onPaste={handlePaste}
                  placeholder={kind === 'task'
                    ? 'Add extra context, steps, or anything you need to remember…'
                    : kind === 'note'
                      ? 'Write down your thoughts, ideas, or anything worth keeping…'
                      : kind === 'file'
                        ? 'Describe the files you are saving…'
                        : 'https://example.com/an-interesting-article'}
                  className={`w-full resize-y rounded-2xl border border-[var(--border)] bg-[var(--field)] px-4 py-3.5 text-sm leading-6 text-[var(--foreground)] outline-none transition-colors placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/60 ${
                    kind === 'note' ? 'min-h-[150px]' : 'min-h-[96px]'
                  }`}
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-[315px] text-[11px] leading-5 text-[var(--muted)]">
                  {kind === 'task' ? taskMode === 'checklist'
                    ? 'All tasks share this group’s reminder; each can be completed independently.'
                    : 'Tasks stay actionable until completed.'
                    : kind === 'note' ? 'Your note is saved as writing, not a to-do.'
                      : kind === 'file' ? 'Attach files to keep with your capture.'
                        : 'Save a URL to revisit whenever you are ready.'}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={saving || success}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] cursor-pointer"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                  {files.length > 0 ? `${files.length} attached` : 'Attach file'}
                </button>
              </div>

              {hasSubmitData && activePreset === 'auto' && (
                <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--subtle)] px-4 py-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[color-mix(in_srgb,var(--accent)_52%,var(--foreground)_48%)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--foreground)]">
                      {kind === 'task' ? 'Suggested reminder' : 'Suggested return'}: {suggestion.returnAt ? returnLabel(suggestion.returnAt) : 'Someday'}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
                      {suggestion.reason} Choose Schedule to change it.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: SCHEDULE */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Prompt Label */}
              <div>
                <p className="text-[11px] sm:text-xs font-semibold text-[#8c897f] select-none tracking-wide">
                  {kind === 'task' ? 'When should LaterBox remind you about this task?' : kind === 'note' ? 'Would you like this note to resurface?' : 'When should LaterBox bring this back?'}
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f5ee] px-3 py-2.5 text-xs text-[#6c6b63]">
                <span className="font-bold text-[#171711]">Saving: </span>
                <span className="break-words">{contentSummary}</span>
              </div>

              {/* Friendly Schedule Preview Banner */}
              <div className="p-4 rounded-2xl bg-[var(--subtle)] border border-[var(--border)] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--accent)] border border-[var(--accent)] flex items-center justify-center text-[var(--accent-foreground)] shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--foreground)]">
                      {effectiveReturnAt ? `Returning ${returnLabel(effectiveReturnAt)}` : 'Someday (no deadline)'}
                    </p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {activePreset === 'auto' ? suggestion.reason
                        : effectiveReturnAt
                          ? 'Will reappear in your inbox on the selected date'
                          : 'Saved to Someday until you decide'}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">
                  {activePreset === 'auto' ? 'Suggested' : activePreset === 'custom' ? 'Custom' : activePreset}
                </span>
              </div>

              {/* Schedule Options Pills (matching One Shortcut Away Section) */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActivePreset('auto');
                    setReturnAt(null);
                    setIsCustomOpen(false);
                    setCustomDateTime('');
                    setError(null);
                  }}
                  className={activePreset === 'auto'
                    ? 'inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2 rounded-full border bg-[var(--accent)] text-[var(--accent-foreground)] border-[var(--accent)] cursor-pointer'
                    : 'inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full border bg-[var(--subtle)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[color-mix(in_srgb,var(--accent)_16%,var(--subtle))] border-transparent cursor-pointer'}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Suggested
                </button>
                {PRESET_OPTIONS.map((opt) => {
                  const isSelected = activePreset === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handlePresetSelect(opt.key)}
                      className={`text-xs font-semibold px-4 py-2 rounded-full transition-all duration-200 cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-bold shadow-xs scale-102 border border-[var(--accent)]'
                          : 'bg-[var(--subtle)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[color-mix(in_srgb,var(--accent)_16%,var(--subtle))] border border-transparent'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setIsCustomOpen(!isCustomOpen)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full transition-all duration-200 cursor-pointer ${
                    activePreset === 'custom' || isCustomOpen
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-bold'
                      : 'bg-[var(--subtle)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[color-mix(in_srgb,var(--accent)_16%,var(--subtle))] border border-transparent'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Custom…</span>
                </button>
              </div>

              {/* Custom Date & Time Picker */}
              {isCustomOpen && (
                <div className="p-4 rounded-2xl bg-[var(--card)] border-2 border-[var(--accent)] space-y-2 mt-2 animate-in fade-in">
                  <label className="block text-xs font-bold text-[var(--foreground)]">
                    Choose custom date and return time:
                  </label>
                  <input
                    type="datetime-local"
                    value={customDateTime}
                    onChange={(e) => handleCustomDateSubmit(e.target.value)}
                    className="block w-full px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--field)] text-xs font-medium text-[var(--foreground)] focus:outline-hidden focus:border-[var(--accent)]"
                  />
                </div>
              )}
            </div>
          )}

          {/* STEP 3: DETAILS & CONTEXT */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Prompt Label */}
              <div>
                <p className="text-[11px] sm:text-xs font-semibold text-[#8c897f] select-none tracking-wide">
                  {kind === 'task' ? 'Organize your task (optional)' : kind === 'note' ? 'Organize your note (optional)' : 'Add tags or manage attachments (optional)'}
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f5ee] px-3 py-2.5 text-xs text-[#6c6b63]">
                <span className="font-bold text-[#171711]">Captured: </span>
                <span className="break-words">{contentSummary}</span>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-[#171711]">{kind === 'task' ? (taskMode === 'checklist' ? 'Group title' : 'Task name') : kind === 'note' ? 'Note title' : 'Title'}</span>
                <input
                  type="text"
                  maxLength={200}
                  value={effectiveTitle}
                  disabled={saving || success}
                  onChange={event => setTitleOverride(event.target.value)}
                  placeholder="Give this item a title (optional)"
                  className="w-full rounded-xl border border-[#e4e0d5] bg-white px-3 py-2.5 text-sm font-semibold text-[#171711] focus:outline-hidden focus:border-[#171711]"
                />
                <span className="block text-[11px] text-[#8c897f]">
                  {kind === 'task' ? (taskMode === 'checklist'
                    ? 'All checklist items stay together under this title.'
                    : 'This is the action you will complete. Details stay in the description.') : kind === 'note' ? 'A short title makes this note easier to find.' : 'Prefilled from your capture. Rename it without changing the original content.'}
                </span>
              </label>

              {/* Tags Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#171711]">
                  <span className="flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#6c6b63]" />
                    <span>Tags & Collections</span>
                  </span>
                  {!showAddTag && (
                    <button
                      type="button"
                      onClick={() => setShowAddTag(true)}
                      className="text-[11px] text-[#6c6b63] hover:text-[#171711] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Custom Tag</span>
                    </button>
                  )}
                </div>

                {suggestion.tags.length > 0 && !tagsTouched && (
                  <p className="text-[11px] text-[#6c6b63]">
                    <Sparkles className="inline h-3 w-3 align-text-bottom" /> Suggested tags are selected. Tap any to change.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  {SUGGESTED_TAGS.map((tag) => {
                    const isSelected = effectiveTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`text-xs px-3 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-bold border border-[var(--accent)]'
                            : 'bg-[var(--subtle)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[color-mix(in_srgb,var(--accent)_16%,var(--subtle))] border border-transparent'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}

                  {/* Any custom selected tags not in suggested */}
                  {effectiveTags
                    .filter((t) => !SUGGESTED_TAGS.includes(t))
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className="text-xs px-3 py-1 rounded-full font-bold bg-[var(--accent)] text-[var(--accent-foreground)] border border-[var(--accent)] cursor-pointer"
                      >
                        #{tag}
                      </button>
                    ))}
                </div>

                {showAddTag && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomTag();
                        }
                      }}
                      placeholder="Type tag name and press enter..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-[#e4e0d5] text-xs font-medium text-[#171711] focus:outline-hidden focus:border-[#171711]"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="px-3 py-1.5 text-xs font-bold bg-[#171711] text-white rounded-xl cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddTag(false)}
                      className="text-xs font-semibold text-[#8c897f] hover:text-[#171711] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Attached Files List */}
              <div className="space-y-2 pt-2 border-t border-[#f4f3ed]">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#6c6b63]">
                  <span>Attached Files ({files.length})</span>
                  {files.length > 0 && (
                    <span>{formatBytes(files.reduce((acc, f) => acc + f.size, 0))}</span>
                  )}
                </div>

                {files.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full p-4 rounded-2xl border-2 border-dashed border-[#e4e0d5] hover:border-[#171711] bg-[#faf9f5] flex items-center justify-center gap-2 text-xs font-semibold text-[#6c6b63] hover:text-[#171711] transition-colors cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>Click to attach files (or drop here)</span>
                  </button>
                ) : (
                  <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                    {files.map((file, idx) => {
                      const ext = file.name.split('.').pop()?.toLowerCase() || '';
                      const isImg =
                        file.type.startsWith('image/') ||
                        ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext);
                      const isPdf = ext === 'pdf' || file.type === 'application/pdf';
                      const isVid = file.type.startsWith('video/');
                      const isAud = file.type.startsWith('audio/');

                      return (
                        <div
                          key={`${file.name}-${idx}`}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#faf9f5] border border-[#e4e0d5]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-6 h-6 rounded-lg bg-white flex items-center justify-center shrink-0 border border-[#e4e0d5]">
                              {isImg ? (
                                <ImageIcon className="w-3 h-3 text-[#0284c7]" />
                              ) : isPdf ? (
                                <FileText className="w-3 h-3 text-red-600" />
                              ) : isVid ? (
                                <PlayCircle className="w-3 h-3 text-rose-600" />
                              ) : isAud ? (
                                <Music2 className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Paperclip className="w-3 h-3 text-[#6c6b63]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#171711] truncate">{file.name}</p>
                              <p className="text-[10px] text-[#9e9b92]">{formatBytes(file.size)}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(idx)}
                            disabled={saving || success}
                            className="p-1 text-[#9e9b92] hover:text-red-600 rounded-md transition-colors cursor-pointer shrink-0"
                            title="Remove file"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Drag Overlay Status */}
          {isDragging && (
            <div className="mt-3 p-3 rounded-2xl border-2 border-dashed border-[#171711] bg-white flex items-center justify-center gap-2 text-xs font-bold text-[#171711]">
              <UploadCloud className="w-4 h-4 animate-bounce" />
              <span>Drop files here to attach</span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mt-3 flex items-center gap-2 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-t border-[var(--border)] bg-[var(--subtle)]">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : 1))}
                disabled={saving || success}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--card)] rounded-xl transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <span className="text-[11px] text-[var(--muted)] hidden sm:inline-block">
                Press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] text-[10px] font-mono text-[var(--foreground)]">
                  ⌘+Enter
                </kbd>{' '}
                to save
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 3 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 2 | 3) : 3))}
                disabled={saving || success}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold text-[var(--foreground)] bg-[var(--card)] border border-[var(--border)] hover:border-[var(--accent)] rounded-xl transition-all cursor-pointer"
              >
                <span>{step === 1 ? 'Schedule' : 'Details'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={saving || !hasSubmitData || success}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-[var(--primary-foreground)] bg-[var(--primary)] hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed rounded-xl shadow-xs transition-all duration-150 cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{files.length > 0 ? 'Uploading…' : 'Saving…'}</span>
                </>
              ) : (
                <span>{kind === 'task' && taskMode === 'checklist' ? 'Create task group' : kind === 'task' ? 'Create task' : kind === 'note' ? 'Save note' : kind === 'file' ? 'Save files' : 'Save link'}</span>
              )}
            </button>
          </div>
        </div>

        {/* Slide-Up Accent Color Fill Overlay (Revealing "SAVED.") */}
        <div
          className={`absolute inset-0 bg-[var(--accent)] flex flex-col items-center justify-center transition-transform duration-500 ease-out z-30 pointer-events-none select-none ${
            success ? 'translate-y-0' : 'translate-y-full'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-[#171711] text-[var(--accent)] flex items-center justify-center mb-3 shadow-md">
            <Check className="w-6 h-6 stroke-[3]" />
          </div>
          <span className="text-2xl font-black tracking-widest text-[var(--accent-foreground)]">
            SAVED.
          </span>
          <p className="text-xs font-semibold text-[var(--accent-foreground)]/75 mt-1">
            {effectiveReturnAt ? `Returning ${returnLabel(effectiveReturnAt)}` : 'Stored in Someday Vault'}
          </p>
        </div>
      </div>
    </div>
  );
}
