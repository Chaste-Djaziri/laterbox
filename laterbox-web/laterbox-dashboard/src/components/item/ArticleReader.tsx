'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  BookOpen,
  Code2,
  FileCode,
  Copy,
  Check,
  Clock,
  User,
  Calendar,
  ExternalLink,
} from 'lucide-react';

interface ArticleReaderProps {
  markdown?: string | null;
  htmlContent?: string | null;
  rawText?: string | null;
  author?: string | null;
  publishedTime?: string | null;
  readingTimeMinutes?: number | null;
  sourceUrl?: string | null;
}

export function ArticleReader({
  markdown,
  htmlContent,
  rawText,
  author,
  publishedTime,
  readingTimeMinutes,
  sourceUrl,
}: ArticleReaderProps) {
  const [activeTab, setActiveTab] = useState<'formatted' | 'markdown' | 'html'>('formatted');
  const [copied, setCopied] = useState(false);

  const effectiveMarkdown = markdown || rawText || '';
  const effectiveHtml = htmlContent || '';

  if (!effectiveMarkdown && !effectiveHtml) {
    return null;
  }

  const handleCopy = () => {
    let textToCopy = '';
    if (activeTab === 'markdown') {
      textToCopy = effectiveMarkdown;
    } else if (activeTab === 'html') {
      textToCopy = effectiveHtml;
    } else {
      textToCopy = effectiveMarkdown || rawText || '';
    }

    if (textToCopy) {
      void navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Format published time nicely
  const formattedDate = publishedTime
    ? (() => {
        try {
          const d = new Date(publishedTime);
          return isNaN(d.getTime()) ? null : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <section className="mt-8 pt-8 border-t border-[var(--border)] space-y-5">
      {/* Reader Mode Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[var(--accent)] flex items-center justify-center text-[var(--accent-foreground)]">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--foreground)]">Article Reader</h2>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
              {readingTimeMinutes && (
                <span className="flex items-center gap-1 font-medium">
                  <Clock className="w-3 h-3" />
                  <span>{readingTimeMinutes} min read</span>
                </span>
              )}
              {author && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-medium">
                    <User className="w-3 h-3" />
                    <span>{author}</span>
                  </span>
                </>
              )}
              {formattedDate && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-medium">
                    <Calendar className="w-3 h-3" />
                    <span>{formattedDate}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* View Mode Switcher and Copy Button */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center p-1 rounded-xl bg-[var(--subtle)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setActiveTab('formatted')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'formatted'
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-2xs'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Formatted</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('markdown')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'markdown'
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-2xs'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Markdown</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('html')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'html'
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)] shadow-2xs'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>HTML</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            title={`Copy ${activeTab === 'markdown' ? 'Markdown' : activeTab === 'html' ? 'HTML' : 'Text'}`}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--card)] hover:bg-[var(--subtle)] border border-[var(--border)] text-xs font-bold text-[var(--foreground)] shadow-2xs transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-[var(--muted)]" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Reader Content Body */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--subtle)] p-6 sm:p-8 overflow-hidden">
        {/* VIEW 1: Formatted Reader */}
        {activeTab === 'formatted' && (
          <div className="space-y-4 max-w-none text-[var(--foreground)] font-serif leading-relaxed text-base sm:text-lg">
            <div className="prose prose-neutral dark:prose-invert max-w-none [&_a]:text-sky-600 dark:[&_a]:text-sky-400 [&_a]:underline [&_img]:max-w-full [&_pre]:overflow-x-auto [&_pre]:whitespace-pre-wrap [&_blockquote]:border-l-4 [&_blockquote]:border-[var(--accent)] [&_blockquote]:pl-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6">
              <ReactMarkdown skipHtml components={{ a: ({children,...props}) => <a {...props} target="_blank" rel="noopener noreferrer">{children}</a> }}>
                {effectiveMarkdown}
              </ReactMarkdown>
            </div>
          </div>
        )}

        {/* VIEW 2: Raw Markdown View */}
        {activeTab === 'markdown' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--muted)]">
              <span className="font-mono">Clean Markdown representation</span>
              <span>{effectiveMarkdown.length} characters</span>
            </div>
            <pre className="p-4 rounded-xl border border-[var(--border)] bg-[#141618] text-[#f4f3ed] font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto whitespace-pre-wrap max-h-[600px] overflow-y-auto selection:bg-[var(--accent)] selection:text-[var(--accent-foreground)]">
              <code>{effectiveMarkdown}</code>
            </pre>
          </div>
        )}

        {/* VIEW 3: Clean HTML Source View */}
        {activeTab === 'html' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--muted)]">
              <span className="font-mono">Sanitized Reader HTML</span>
              <span>{effectiveHtml.length || effectiveMarkdown.length} characters</span>
            </div>
            <pre className="p-4 rounded-xl border border-[var(--border)] bg-[#141618] text-[#7dd3fc] font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto whitespace-pre-wrap max-h-[600px] overflow-y-auto selection:bg-[var(--accent)] selection:text-[var(--accent-foreground)]">
              <code>{effectiveHtml || `<p>${effectiveMarkdown}</p>`}</code>
            </pre>
          </div>
        )}
      </div>

      {sourceUrl && /^https?:\/\//i.test(sourceUrl) && (
        <div className="flex items-center justify-end text-xs text-[var(--muted)] pt-1">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline font-medium"
          >
            <span>Read full original article at source</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </section>
  );
}
