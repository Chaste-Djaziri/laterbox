// laterbox-web/src/components/item/ItemDetailView.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MediaEmbed } from '@/components/item/MediaEmbed';
import { getMusicSource, MusicSourceIcon, musicSourceLabel } from '@/components/music/MusicSource';
import { NoteEditor } from '@/components/item/NoteEditor';
import { TaskGroupChecklist } from '@/components/item/TaskGroupChecklist';
import { readTaskChecklist, taskChecklistProgress, type TaskChecklistEntry } from '@/lib/utils/taskChecklist';
import { ArticleReader } from '@/components/item/ArticleReader';
import { AddToCollectionModal } from '@/components/collections/AddToCollectionModal';
import { ReturnTimePicker } from '@/components/scheduling/ReturnTimePicker';
import { isDue, formatInboxAge } from '@/lib/utils/schedule';
import { useItems } from '@/lib/store/ItemContext';
import { extractDomain, formatTimeAgo, buildTextFragmentUrl } from '@/lib/utils/url';
import { fetchAttachmentDownloadUrl } from '@/lib/utils/attachment';
import { Attachment } from '@/lib/supabase/types';
import { VideoPlayerComponent } from '@/components/media/VideoPlayerComponent';
import { AudioPlayerComponent } from '@/components/media/AudioPlayerComponent';
import { isTaskComplete, safeExternalItemUrl, shouldShowArticleReader } from '@/lib/utils/itemDetailPresentation';
import {
  ArrowLeft,
  Star,
  CheckCircle,
  Archive,
  Inbox,
  FolderPlus,
  Folder,
  ExternalLink,
  Trash2,
  Copy,
  Check,
  Quote,
  Clock,
  Link2,
  Paperclip,
  Download,
  FileText,
  PlayCircle,
  Music2,
  ImageIcon,
  ChevronDown,
  ChevronUp,
  Apple,
  Laptop,
  Terminal,
  Smartphone,
  Puzzle,
  Globe,
  Play,
  StickyNote,
  Tag,
} from 'lucide-react';

/** Image previews open the original page when it has a safe external address. */
function SourcePreviewImage({
  src, alt, href, onError,
}: {
  src: string; alt: string; href: string | null; onError: () => void;
}) {
  const visual = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} onError={onError} className="h-full w-full object-cover" />
      {href && (
        <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Open source <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
    </>
  );
  if (!href) return <div className="absolute inset-0">{visual}</div>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open original source for ${alt}`}
      title="Open original source in a new tab"
      className="group absolute inset-0 block cursor-pointer focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-[var(--accent)]"
    >
      {visual}
    </a>
  );
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentRow({ attachment }: { attachment: Attachment }) {
  const [downloading, setDownloading] = useState(false);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(true);

  const ext = attachment.file_extension.toLowerCase();
  const mime = attachment.mime_type.toLowerCase();
  const isImage = mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'svg'].includes(ext);
  const isPdf = ext === 'pdf' || mime === 'application/pdf';
  const isVideo = mime.startsWith('video/') || ['mp4', 'mov', 'mkv', 'webm'].includes(ext);
  const isAudio = mime.startsWith('audio/') || ['mp3', 'm4a', 'wav', 'aac', 'ogg'].includes(ext);

  useEffect(() => {
    if (attachment.local_path?.startsWith('data:') || attachment.local_path?.startsWith('http')) {
      setMediaUrl(attachment.local_path);
      return;
    }
    fetchAttachmentDownloadUrl(attachment.id, attachment.user_id ?? null).then((url) => {
      if (url) setMediaUrl(url);
    });
  }, [attachment.id, attachment.local_path, attachment.user_id]);

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const url = mediaUrl || (await fetchAttachmentDownloadUrl(attachment.id, attachment.user_id ?? null));
      if (url) {
        const a = document.createElement('a');
        a.href = url;
        a.download = attachment.original_file_name || 'download';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        alert('Could not generate download URL. Please try again.');
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-[var(--subtle)] border border-[var(--border)] flex flex-col gap-3 transition-all">
      {/* Live Preview Media Area */}
      {mediaUrl && (
        <>
          {/* Image Preview */}
          {isImage && (
            <div className="w-full max-h-96 rounded-2xl overflow-hidden bg-[var(--card)] border border-[var(--border)] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mediaUrl}
                alt={attachment.original_file_name}
                className="w-full h-auto max-h-96 object-contain"
              />
            </div>
          )}

          {/* PDF Viewer */}
          {isPdf && (
            <div className="w-full rounded-2xl overflow-hidden bg-[var(--card)] border border-[var(--border)]">
              <div className="p-2.5 bg-red-500/10 border-b border-red-500/20 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> PDF Preview
                </span>
                <div className="flex items-center gap-3">
                  <a
                    href={mediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                    title="Open PDF in external tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open External Tab</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setExpanded(!expanded)}
                    className="text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    {expanded ? (
                      <>
                        <span>Collapse</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <span>Expand</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
              {expanded && (
                <iframe
                  src={`${mediaUrl}#toolbar=1&navpanes=0`}
                  title={attachment.original_file_name}
                  className="w-full h-96 border-0"
                />
              )}
            </div>
          )}

          {/* Video.js 10 Video Player */}
          {isVideo && (
            <VideoPlayerComponent src={mediaUrl} title={attachment.original_file_name} />
          )}

          {/* Video.js 10 Audio Player */}
          {isAudio && (
            <AudioPlayerComponent src={mediaUrl} title={attachment.original_file_name} />
          )}
        </>
      )}

      {/* Attachment Details Footer */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--card)] flex items-center justify-center shrink-0 border border-[var(--border)] shadow-2xs">
            {isImage ? (
              <ImageIcon className="w-4 h-4 text-sky-500" />
            ) : isPdf ? (
              <FileText className="w-4 h-4 text-red-500" />
            ) : isVideo ? (
              <PlayCircle className="w-4 h-4 text-rose-500" />
            ) : isAudio ? (
              <Music2 className="w-4 h-4 text-emerald-500" />
            ) : (
              <Paperclip className="w-4 h-4 text-[var(--muted)]" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--foreground)] truncate">
              {attachment.original_file_name}
            </p>
            <div className="flex items-center gap-2 text-[10px] text-[var(--muted)]">
              <span>{attachment.file_extension.toUpperCase()} • {formatBytes(attachment.byte_size)}</span>
              {attachment.r2_object_key && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle className="h-2.5 w-2.5" /> Cloud synced
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          title={`Download ${attachment.original_file_name}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--card)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)] border border-[var(--border)] text-xs font-bold text-[var(--foreground)] shadow-2xs transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{downloading ? 'Downloading…' : 'Download'}</span>
        </button>
      </div>
    </div>
  );
}

export function ItemDetailView({
  id,
  backHref = '/inbox',
  onBack,
  embedded = false,
}: {
  id: string;
  backHref?: string;
  onBack?: () => void;
  embedded?: boolean;
}) {
  const router = useRouter();

  const handleBackClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (onBack) {
      event.preventDefault();
      onBack();
    }
  };
  const {
    getItemById,
    now,
    setFavorite,
    reschedule,
    keepItem,
    archiveItem,
    markSeen,
    markUnseen,
    deleteItem,
    updateTaskChecklist,
  } = useItems();

  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);

  const item = getItemById(id);

  useEffect(() => {
    if (item && item.status === 'inbox' && !item.seen) {
      markSeen(item.id);
    }
  }, [item?.id, item?.status, item?.seen, markSeen]);

  if (!item) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--foreground)]">Item Not Found</h2>
        <p className="text-sm text-[var(--muted)]">The item you are looking for does not exist or was deleted.</p>
        <Link
          href={backHref}
          onClick={handleBackClick}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-bold shadow-xs hover:brightness-95 transition-all"
        >
          <span>Back to Inbox</span>
        </Link>
      </div>
    );
  }

  const attachments = item.attachments || [];
  const primaryAttachment = attachments.length > 0 ? attachments[0] : null;

  const domain = extractDomain(item.url) || item.metadata?.domain || (item.url ? 'link' : null);
  const title = item.metadata?.title || item.title || primaryAttachment?.original_file_name || domain || 'Saved Item';
  const description = item.metadata?.description || item.text_content;
  const timeAgo = formatTimeAgo(item.created_at);
  const previewImage = item.metadata?.preview_image_url;
  const externalUrl = safeExternalItemUrl(item.url);
  const isTask = item.type === 'task';
  const checklistEntries = readTaskChecklist(item);
  const checklistProgress = checklistEntries ? taskChecklistProgress(checklistEntries) : null;
  const taskCompleted = isTaskComplete(item);
  const hasTaskDetails = isTask && Boolean(item.text_content?.trim()) &&
    item.text_content?.trim() !== title.trim();

  // Determine platform card format category
  const ext = (primaryAttachment?.file_extension || primaryAttachment?.original_file_name || title || '')
    .split('.')
    .pop()
    ?.toLowerCase() || '';

  const isPsd = ext === 'psd' || item.metadata?.content_type === 'design' || title.toLowerCase().endsWith('.psd');
  const isPdf = ext === 'pdf' || item.metadata?.content_type === 'document' || title.toLowerCase().endsWith('.pdf');
  const isVideo = item.type === 'video' || item.metadata?.content_type === 'video' || (item.url && (item.url.includes('youtube.com') || item.url.includes('youtu.be') || item.url.includes('vimeo.com')));
  const musicSource = getMusicSource(item.url);
  const isMusic = item.type === 'music' || item.metadata?.content_type === 'music' || musicSource !== 'music';
  const isLyrica = !!(item.url && item.url.includes('lyricarw.com'));
  const isNote = !isTask && (
    item.type === 'note' || item.metadata?.content_type === 'note' ||
    (!item.url && !primaryAttachment && Boolean(item.text_content))
  );
  const isArticle = item.type === 'article' || item.metadata?.content_type === 'article' || (domain && (domain.includes('notion.so') || domain.includes('medium.com')));

  // Structured tags + embed info + article reader content parsing
  let tags: string[] = [];
  let storedEmbedProvider: string | null = null;
  let storedEmbedUrl: string | null = null;
  let storedEmbedHeight: number | null = null;
  let storedMarkdown: string | null = null;
  let storedHtml: string | null = null;
  let storedAuthor: string | null = null;
  let storedPublishedTime: string | null = null;
  let storedReadingTime: number | null = null;

  if (item.metadata?.structured_data) {
    try {
      const data =
        typeof item.metadata.structured_data === 'string'
          ? JSON.parse(item.metadata.structured_data)
          : item.metadata.structured_data;
      if (Array.isArray(data?.tags)) tags = (data.tags as string[]).slice(0, 8);
      if (data?.embedProvider) storedEmbedProvider = data.embedProvider;
      if (data?.embedUrl) storedEmbedUrl = data.embedUrl;
      if (data?.embedHeight) storedEmbedHeight = data.embedHeight;
      if (typeof data?.markdown === 'string' && data.markdown.trim().length > 0) storedMarkdown = data.markdown;
      if (typeof data?.htmlContent === 'string' && data.htmlContent.trim().length > 0) storedHtml = data.htmlContent;
      if (typeof data?.author === 'string') storedAuthor = data.author;
      if (typeof data?.publishedTime === 'string') storedPublishedTime = data.publishedTime;
      if (typeof data?.readingTimeMinutes === 'number') storedReadingTime = data.readingTimeMinutes;
    } catch (_) {}
  }

  if (item.content) {
    storedMarkdown = item.content.markdown || storedMarkdown;
    if (item.content.markdown) storedHtml = null;
    storedAuthor = item.content.author || storedAuthor;
    storedPublishedTime = item.content.published_at || storedPublishedTime;
  }

  const destinationUrl = item.url
    ? buildTextFragmentUrl(item.url, item.text_content, item.text_selector ? JSON.parse(item.text_selector).before : null)
    : null;

  const showArticleReader = shouldShowArticleReader(item, storedMarkdown, storedHtml);
  const itemCollections = item.collections || [];

  const updateChecklistEntries = async (entries: TaskChecklistEntry[]) => {
    if (taskSaving || !checklistEntries || item.deleted_at) return;
    setTaskSaving(true);
    setTaskError(null);
    try {
      await updateTaskChecklist(item.id, entries);
    } catch (error) {
      setTaskError(error instanceof Error ? error.message : 'Could not save the checklist.');
      throw error;
    } finally {
      setTaskSaving(false);
    }
  };

  const toggleTaskCompletion = async () => {
    if (!isTask || taskSaving || item.deleted_at) return;
    setTaskSaving(true);
    setTaskError(null);
    try {
      if (taskCompleted) await markUnseen(item.id);
      else await archiveItem(item.id);
    } catch {
      setTaskError('Could not update the task. Please try again.');
    } finally {
      setTaskSaving(false);
    }
  };

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this item?')) {
      await deleteItem(item.id);
      if (onBack) onBack();
      else router.push(backHref);
    }
  };

  const handleCopyLink = () => {
    const textToCopy = destinationUrl || item.url || item.text_content || title;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* The embedded email-view header owns these actions; standalone route keeps them here. */}
        {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          {!embedded && (
            <Link
              href={backHref}
              onClick={handleBackClick}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold text-[var(--muted)] hover:text-[var(--foreground)] bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--subtle)] transition-colors shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Inbox</span>
            </Link>
          )}

          <div className="flex items-center gap-1.5">
            {/* Star Button */}
            <button
              type="button"
              onClick={() => setFavorite(item.id, !item.favorite)}
              title={item.favorite ? 'Unstar' : 'Star'}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                item.favorite
                  ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/15'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--subtle)]'
              }`}
            >
              <Star className={`w-5 h-5 ${item.favorite ? 'fill-amber-500' : ''}`} />
            </button>

            {/* Keep in Library / Archive / Move to Inbox Button */}
            {item.status === 'inbox' || item.status === 'deferred' ? (
              <button
                type="button"
                onClick={() => keepItem(item.id)}
                title="Keep in Library"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[var(--accent)] hover:brightness-95 text-[var(--accent-foreground)] transition-all cursor-pointer shadow-2xs"
              >
                <CheckCircle className="w-4 h-4" />
                <span className="hidden sm:inline">Keep</span>
              </button>
            ) : item.status === 'saved' ? (
              <button
                type="button"
                onClick={() => archiveItem(item.id)}
                title="Archive"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--subtle)] transition-colors cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                <span className="hidden sm:inline">Archive</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => markUnseen(item.id)}
                title="Move back to Inbox"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[var(--accent)] hover:brightness-95 text-[var(--accent-foreground)] transition-all cursor-pointer"
              >
                <Inbox className="w-4 h-4" />
                <span className="hidden sm:inline">Move to Inbox</span>
              </button>
            )}

            {/* Add to Collection Button */}
            <button
              type="button"
              onClick={() => setCollectionModalOpen(true)}
              title="Add to Collection"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[var(--foreground)] bg-[var(--card)] hover:bg-[var(--subtle)] border border-[var(--border)] transition-colors cursor-pointer shadow-2xs"
            >
              <FolderPlus className="w-4 h-4 text-[var(--muted)]" />
              <span className="hidden sm:inline">Collections</span>
            </button>

            {/* Copy Button */}
            <button
              type="button"
              onClick={handleCopyLink}
              title={item.url ? 'Copy Link' : 'Copy Text'}
              className="p-2 rounded-xl text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--subtle)] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Copy className="w-5 h-5" />}
            </button>

            {/* External source Link */}
            {item.url && (
              <a
                href={destinationUrl || item.url}
                target="_blank"
                rel="noreferrer"
                title="Open Source in New Tab"
                className="p-2 rounded-xl text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--subtle)] transition-colors"
              >
                <ExternalLink className="w-5 h-5" />
              </a>
            )}

            {/* Delete Button */}
            <button
              type="button"
              onClick={handleDelete}
              title="Delete Item"
              className="p-2 rounded-xl text-[var(--muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
        )}

        {item.status === 'inbox' && (
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--foreground)]">
            <Clock className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
            <div>
              <span className="font-semibold">In Inbox</span>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {formatInboxAge(item, now) ?? 'Inbox entry time unavailable for this older item'}
              </p>
            </div>
          </div>
        )}

        {/* Reschedule is available in the email view header for embedded details. */}
        {!embedded && (
        <div className="bg-[var(--card)] p-4 rounded-2xl border border-[var(--border)]">
          <ReturnTimePicker
            value={item.return_at ?? null}
            onChange={(value) => {
              void reschedule(item.id, value);
            }}
          />
        </div>
        )}

        {/* ========================================================================= */}
        {/* Main Item Card: Multi-Platform Identification & Visual Previews */}
        {/* ========================================================================= */}
        <article className="rounded-[28px] sm:rounded-[34px] bg-[var(--card)] border border-[var(--border)] shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.35)] overflow-hidden transition-all duration-200">
          {/* FORMAT 1: PSD / Design File */}
          {isTask ? (
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--subtle)] px-6 py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent)] text-[var(--accent-foreground)]">
                  <CheckCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-black text-[var(--foreground)]">{checklistEntries ? 'Task group' : 'Task'}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {checklistProgress
                      ? `${checklistProgress.done} of ${checklistProgress.total} tasks completed`
                      : 'Something to get done'}
                  </p>
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                taskCompleted
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                  : 'border border-[var(--border)] bg-[var(--card)] text-[var(--muted)]'
              }`}>{taskCompleted ? 'Completed' : 'To do'}</span>
            </div>
          ) : isPsd ? (
            <div className="relative w-full h-52 sm:h-64 bg-gradient-to-tr from-[#1e1b4b] via-[#701a75] via-[#ec4899] to-[#84cc16] overflow-hidden flex items-center justify-center border-b border-[var(--border)]">
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-white/80" />
                <span>Design File</span>
              </div>
              <div className="absolute bottom-4 left-4 w-11 h-11 rounded-2xl bg-[#001e36] text-[#31a8ff] font-black text-lg flex items-center justify-center shadow-lg border border-white/20">
                Ps
              </div>
            </div>
          ) : isPdf ? (
            /* FORMAT 2: PDF Document Simulated Sheet */
            <div className="relative w-full h-52 sm:h-64 bg-[var(--subtle)] flex items-center justify-center overflow-hidden border-b border-[var(--border)]">
              <div className="w-52 sm:w-60 h-36 sm:h-44 bg-[var(--card)] rounded-xl shadow-md border border-[var(--border)] p-5 space-y-2.5 flex flex-col justify-center">
                <div className="h-2 bg-[var(--border)] rounded-full w-full" />
                <div className="h-2 bg-[var(--border)] rounded-full w-5/6" />
                <div className="h-2 bg-[var(--border)] rounded-full w-4/6" />
                <div className="h-2 bg-[var(--border)] rounded-full w-full" />
                <div className="h-2 bg-[var(--border)] rounded-full w-3/4" />
              </div>
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-white/80" />
                <span>PDF Document</span>
              </div>
              <div className="absolute bottom-4 left-4 w-11 h-11 rounded-2xl bg-[#ef4444] text-white font-black text-sm flex items-center justify-center shadow-lg border border-white/20">
                PDF
              </div>
            </div>
          ) : isVideo ? (
            /* FORMAT 3: Video with Rich OG Image / Player */
            <div className="relative w-full h-52 sm:h-72 bg-black overflow-hidden border-b border-[var(--border)]">
              {previewImage && !imgError ? (
                <SourcePreviewImage
                  src={previewImage}
                  alt={title}
                  href={externalUrl}
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-neutral-800 to-neutral-950 flex items-center justify-center">
                  <Play className="w-12 h-12 text-white/50" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
              <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                <span>{domain || 'youtube.com'}</span>
              </div>
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#ea4335] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                <Play className="w-3 h-3 fill-white" />
                <span>Video</span>
              </div>
            </div>
          ) : isMusic ? (
            /* FORMAT 4: Music / Audio with Artwork & Floating Play Button */
            <div className={`relative w-full h-52 sm:h-72 overflow-hidden border-b border-[var(--border)] ${isLyrica ? 'bg-purple-950' : 'bg-neutral-900'}`}>
              {previewImage && !imgError ? (
                <SourcePreviewImage
                  src={previewImage}
                  alt={title}
                  href={externalUrl}
                  onError={() => setImgError(true)}
                />
              ) : isLyrica ? (
                <div className="w-full h-full bg-gradient-to-br from-purple-900 via-violet-900 to-indigo-950 flex flex-col items-center justify-center gap-3">
                  <Music2 className="w-12 h-12 text-purple-300" />
                  <span className="px-3 py-1 rounded-full bg-purple-700/60 text-purple-200 text-xs font-black tracking-widest border border-purple-500/40">LYRICA</span>
                </div>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-emerald-900 to-teal-950 flex items-center justify-center">
                  <Music2 className="w-12 h-12 text-emerald-400" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30" />
              <div className={`absolute top-4 right-4 px-3 py-1 rounded-full backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm ${isLyrica ? 'bg-purple-600/80' : 'bg-black/60'}`}>
                <MusicSourceIcon source={musicSource} className="w-3 h-3" />
                <span>{musicSourceLabel(musicSource)}</span>
              </div>
              {/* Floating Circular Play Button */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className={`w-14 h-14 rounded-full text-white flex items-center justify-center shadow-xl pl-1 border border-white/20 backdrop-blur-md ${isLyrica ? 'bg-purple-600/90' : 'bg-black/75'}`}>
                  <Play className="w-6 h-6 fill-white" />
                </div>
              </div>
            </div>
          ) : isNote ? (
            /* FORMAT 5: Note Banner */
            <div className="p-6 bg-[var(--subtle)] border-b border-[var(--border)] flex items-center justify-between">
              <div className="w-10 h-10 rounded-2xl bg-[var(--accent)] flex items-center justify-center text-[var(--accent-foreground)]">
                <StickyNote className="w-5 h-5" />
              </div>
              <div className="px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] text-xs font-bold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                <span>Note</span>
              </div>
            </div>
          ) : previewImage && !imgError ? (
            /* FORMAT 6: Rich OpenGraph Hero Image for Web Articles & Links */
            <div className="relative w-full h-52 sm:h-72 bg-neutral-900 overflow-hidden border-b border-[var(--border)]">
              <SourcePreviewImage
                src={previewImage}
                alt={title}
                href={externalUrl}
                onError={() => setImgError(true)}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
              {domain && (
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                  <span>{domain}</span>
                </div>
              )}
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
                <Globe className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="capitalize">{item.metadata?.content_type || 'Web'}</span>
              </div>
            </div>
          ) : isArticle ? (
            /* FORMAT 7: Article Banner (fallback when no preview image) */
            <div className="p-6 bg-[var(--subtle)] border-b border-[var(--border)] flex items-center justify-between">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--card)] border border-[var(--border)] text-xs font-bold text-[var(--foreground)] shadow-2xs">
                <Globe className="w-4 h-4 text-[var(--muted)]" />
                <span>{domain || 'Article'}</span>
              </div>
              <div className="px-3 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-bold flex items-center gap-1.5">
                <span>Article</span>
              </div>
            </div>
          ) : null}

          {/* Card Body Details */}
          <div className="p-6 sm:p-8 space-y-6">
            {/* Metadata Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
              <div className="flex flex-wrap items-center gap-2">
                {item.metadata?.favicon_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.metadata.favicon_url}
                    alt=""
                    className="w-4 h-4 rounded-xs object-contain"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <Link2 className="w-4 h-4 text-[var(--muted)]" />
                )}
                {domain && <span className="font-bold text-[var(--foreground)]">{domain}</span>}
                {domain && <span>•</span>}
                <div className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{timeAgo}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Platform / OS Badge */}
                {(() => {
                  let osLabel: string | null = null;
                  if (item.metadata?.structured_data) {
                    try {
                      const parsed =
                        typeof item.metadata.structured_data === 'string'
                          ? JSON.parse(item.metadata.structured_data)
                          : item.metadata.structured_data;
                      if (parsed?.os) osLabel = parsed.os;
                      else if (parsed?.source === 'browserExtension') osLabel = 'Extension';
                    } catch (_) {}
                  }
                  if (!osLabel && item.metadata?.classification_source) {
                    const src = item.metadata.classification_source;
                    if (src === 'browserExtension' || src === 'extension') osLabel = 'Extension';
                    else if (src === 'macosShare' || src === 'desktopQuickCapture') osLabel = 'macOS';
                    else if (src === 'iosShare') osLabel = 'iOS';
                    else if (src === 'androidShare') osLabel = 'Android';
                    else if (src === 'web') osLabel = 'Web';
                  }

                  if (!osLabel) return null;

                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--subtle)] text-[var(--muted)] border border-[var(--border)]">
                      {osLabel === 'macOS' || osLabel === 'iOS' ? (
                        <Apple className="w-2.5 h-2.5" />
                      ) : osLabel === 'Windows' ? (
                        <Laptop className="w-2.5 h-2.5" />
                      ) : osLabel === 'Linux' ? (
                        <Terminal className="w-2.5 h-2.5" />
                      ) : osLabel === 'Android' ? (
                        <Smartphone className="w-2.5 h-2.5" />
                      ) : osLabel === 'Extension' ? (
                        <Puzzle className="w-2.5 h-2.5" />
                      ) : (
                        <Globe className="w-2.5 h-2.5" />
                      )}
                      <span>{osLabel}</span>
                    </span>
                  );
                })()}

                {/* Status Badge */}
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    item.status === 'inbox' || item.status === 'deferred' || item.status === 'saved'
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border border-[var(--border)] bg-[var(--subtle)] text-[var(--muted)]'
                  }`}
                >
                  {isDue(item, now)
                    ? 'Inbox'
                    : item.status === 'deferred'
                    ? item.return_at
                      ? 'Scheduled'
                      : 'Someday'
                    : item.status === 'saved'
                    ? 'Kept'
                    : isTask
                      ? 'Completed'
                      : 'Archived'}
                </span>
              </div>
            </div>

            {/* Collections Pill Bar */}
            {itemCollections.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs font-semibold text-[var(--muted)] mr-1 flex items-center gap-1">
                  <Folder className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>In:</span>
                </span>
                {itemCollections.map((col) => (
                  <Link
                    key={col.id}
                    href={`/library/${col.id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--accent)] text-[var(--accent-foreground)] hover:brightness-95 transition-all"
                  >
                    <span>{col.name}</span>
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => setCollectionModalOpen(true)}
                  className="text-xs text-[var(--muted)] hover:text-[var(--foreground)] hover:underline font-semibold ml-1 cursor-pointer"
                >
                  + Edit
                </button>
              </div>
            )}

            {/* Title & Subtitle */}
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-black text-[var(--foreground)] tracking-tight leading-snug">
                {title}
              </h1>
              {description && description !== item.text_content && (
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed">
                  {description}
                </p>
              )}
            </div>

            {checklistEntries && (
              <TaskGroupChecklist
                entries={checklistEntries}
                busy={taskSaving || Boolean(item.deleted_at)}
                error={taskError}
                onUpdate={updateChecklistEntries}
              />
            )}

            {isTask && !checklistEntries && (
              <section aria-label="Task completion" className="rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-4 sm:p-5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={taskCompleted}
                  aria-label={taskCompleted ? 'Reopen completed task' : 'Mark task as complete'}
                  disabled={taskSaving || Boolean(item.deleted_at)}
                  onClick={() => void toggleTaskCompletion()}
                  className="group flex w-full items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-60 focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 transition-colors ${
                    taskCompleted
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border)] bg-[var(--card)] text-transparent group-hover:border-[var(--accent)]'
                  }`}>
                    <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-black ${taskCompleted ? 'text-[var(--muted)] line-through' : 'text-[var(--foreground)]'}`}>
                      {taskCompleted ? 'Task completed' : 'Mark as completed'}
                    </span>
                    <span className="mt-1 block text-xs text-[var(--muted)]">
                      {taskCompleted ? 'Checked off. Select again to reopen this task.' : 'Check this when the task is done.'}
                    </span>
                  </span>
                </button>
                {taskError && <p role="alert" className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">{taskError}</p>}
              </section>
            )}

            {/* Multi-Platform Tags */}
            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Tag className="w-3 h-3 text-[var(--muted)] mr-1" />
                {tags.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--subtle)] text-[var(--muted)] border border-[var(--border)]"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}

            {/* Media Embed for Videos or Music */}
            {item.url && (
              <MediaEmbed
                url={item.url}
                title={title}
                embedProvider={storedEmbedProvider}
                embedUrl={storedEmbedUrl}
                embedHeight={storedEmbedHeight}
              />
            )}

            {/* Highlighted Quote Fragment (if user specifically captured a highlight) */}
            {item.url && item.text_content && item.text_selector && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  <Quote className="w-4 h-4" />
                  <span>Captured Highlight</span>
                </div>
                <p className="text-sm font-medium italic leading-relaxed">
                  &ldquo;{item.text_content}&rdquo;
                </p>
                {destinationUrl && (
                  <div className="pt-1">
                    <a
                      href={destinationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:underline"
                    >
                      <span>View in source context</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Text for notes and task instructions is content, not article-reader input. */}
            {!item.url && item.text_content && !primaryAttachment && !showArticleReader &&
              (!isTask || hasTaskDetails) && (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-4 sm:p-5">
                <h2 className="mb-2 text-xs font-black uppercase tracking-wide text-[var(--muted)]">
                  {isTask ? 'Task details' : isNote ? 'Note' : 'Saved text'}
                </h2>
                <div className="whitespace-pre-wrap break-words text-sm leading-7 text-[var(--foreground)]">{item.text_content}</div>
              </section>
            )}

            {item.content?.truncated && (
              <p role="status" className="text-sm text-amber-700 dark:text-amber-300">This saved snapshot was shortened. Open the source for the full content.</p>
            )}
            {/* Multi-Format Article Reader: Formatted, Markdown, HTML View */}
            {showArticleReader && (
              <ArticleReader
                markdown={storedMarkdown}
                htmlContent={storedHtml}
                rawText={null}
                author={storedAuthor}
                publishedTime={storedPublishedTime}
                readingTimeMinutes={storedReadingTime}
                sourceUrl={destinationUrl || item.url}
              />
            )}

            {/* Attached Files & Assets */}
            {attachments.length > 0 && (
              <div className="pt-4 border-t border-[var(--border)] space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)] uppercase tracking-wider">
                  <Paperclip className="w-3.5 h-3.5 text-[var(--muted)]" />
                  <span>Attachments ({attachments.length})</span>
                </div>
                <div className="space-y-4">
                  {attachments.map((att) => (
                    <AttachmentRow key={att.id} attachment={att} />
                  ))}
                </div>
              </div>
            )}

            {/* Platform Branding Footer */}
            <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                {isMusic ? (
                  <div className="flex items-center gap-1.5 text-[#1db954]">
                    <MusicSourceIcon source={musicSource} className="w-4 h-4" />
                    <span className="font-bold">{musicSourceLabel(musicSource)}</span>
                  </div>
                ) : isVideo ? (
                  <div className="flex items-center gap-1.5 text-[#ea4335]">
                    <Play className="w-4 h-4 fill-[#ea4335]" />
                    <span className="font-bold">YouTube</span>
                  </div>
                ) : isArticle ? (
                  <div className="flex items-center gap-1.5 text-[var(--foreground)]">
                    <Globe className="h-4 w-4" aria-hidden="true" />
                    <span className="font-bold">Article</span>
                  </div>
                ) : isPsd ? (
                  <div className="flex items-center gap-1.5 text-[var(--foreground)]">
                    <div className="w-4 h-4 rounded-xs bg-[#001e36] text-[#31a8ff] text-[9px] font-black flex items-center justify-center">
                      Ps
                    </div>
                    <span className="font-bold">Adobe Photoshop</span>
                  </div>
                ) : isPdf ? (
                  <div className="flex items-center gap-1.5 text-red-600 dark:text-red-400">
                    <FileText className="w-4 h-4" />
                    <span className="font-bold">PDF Document</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <StickyNote className="w-4 h-4 text-[var(--muted)]" />
                    <span>{isTask ? 'Task' : isNote ? 'Personal Note' : 'Saved Item'}</span>
                  </div>
                )}
                <span>•</span>
                <span>{timeAgo}</span>
              </div>

              {item.url && (
                <a
                  href={destinationUrl || item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] hover:brightness-95 text-xs font-bold text-[var(--accent-foreground)] shadow-xs transition-all cursor-pointer"
                >
                  <span>
                    {isMusic
                      ? `Open in ${musicSourceLabel(musicSource)}`
                      : isVideo
                      ? 'Watch on YouTube'
                      : isArticle
                      ? 'Read original article'
                      : 'Open Link'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </article>

        {/* Personal Note Editor */}
        <NoteEditor key={item.id} itemId={item.id} initialContent={item.note?.content} />
      </div>

      {/* Add / Manage Collections Modal */}
      <AddToCollectionModal
        item={item}
        isOpen={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
      />
    </>
  );
}
