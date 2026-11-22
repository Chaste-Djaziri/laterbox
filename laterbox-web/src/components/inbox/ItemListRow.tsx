'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LaterBoxItem } from '@/lib/supabase/types';
import { useItems } from '@/lib/store/ItemContext';
import { useWebsitePreviewsEnabled } from '@/lib/utils/websitePreviewPreference';
import { formatTimeAgo, extractDomain, buildTextFragmentUrl } from '@/lib/utils/url';
import {
  Star,
  CheckCircle,
  Archive,
  Inbox,
  ExternalLink,
  Trash2,
  FileText,
  PlayCircle,
  Music2,
  StickyNote,
  Link2,
  Paperclip,
  Folder,
  FolderPlus,
  Copy,
  Check,
  MoreVertical,
} from 'lucide-react';
import { RescheduleAction } from '../scheduling/RescheduleAction';
import { AddToCollectionModal } from '../collections/AddToCollectionModal';
import { resolveItemPreviewImageUrl } from '@/lib/utils/emailFormatters';

export function ItemListRow({ item }: { item: LaterBoxItem }) {
  const showPreviews = useWebsitePreviewsEnabled();
  const router = useRouter();
  const { setFavorite, keepItem, archiveItem, markUnseen, deleteItem } = useItems();
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const attachments = item.attachments || [];
  const hasAttachments = attachments.length > 0;

  const domain = extractDomain(item.url) || item.metadata?.domain;
  const title = item.metadata?.title || item.title || (hasAttachments ? attachments[0].original_file_name : null) || domain || 'Saved Item';
  const timeAgo = formatTimeAgo(item.created_at);
  const contentType = item.metadata?.content_type || (hasAttachments ? 'file' : item.url ? 'link' : 'note');

  const destinationUrl = item.url
    ? buildTextFragmentUrl(item.url, item.text_content, item.text_selector ? JSON.parse(item.text_selector).before : null)
    : `/item/${item.id}`;

  const renderIcon = () => {
    if (hasAttachments) {
      return <Paperclip className="w-5 h-5 text-[#0284c7] shrink-0" />;
    }
    switch (contentType) {
      case 'video':
        return <PlayCircle className="w-5 h-5 text-red-500 shrink-0" />;
      case 'music':
        return <Music2 className="w-5 h-5 text-emerald-600 shrink-0" />;
      case 'article':
        return <FileText className="w-5 h-5 text-[#171711] shrink-0" />;
      case 'note':
        return <StickyNote className="w-5 h-5 text-amber-600 shrink-0" />;
      default:
        return <Link2 className="w-5 h-5 text-[#6c6b63] shrink-0" />;
    }
  };

  const handleRowClick = () => {
    router.push(`/item/${item.id}`);
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const textToCopy = item.url || item.text_content || title;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    setMenuOpen(false);
  };

  const previewImageUrl = showPreviews ? resolveItemPreviewImageUrl(item) : null;

  return (
    <>
      <div
        onClick={handleRowClick}
        className="group relative flex items-center justify-between gap-4 p-3.5 sm:p-4 rounded-2xl bg-white border border-[#e4e0d5] hover:border-[#cfdb84] hover:shadow-xs transition-all cursor-pointer overflow-hidden"
      >
        {/* Anime-card style right-aligned fading OG image watermark */}
        {previewImageUrl && (
          <div className="absolute right-0 top-0 bottom-0 w-48 sm:w-72 md:w-96 pointer-events-none overflow-hidden select-none z-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImageUrl}
              alt=""
              className="w-full h-full object-cover object-right opacity-65 group-hover:opacity-85 transition-opacity duration-300"
              style={{
                maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 35%, rgba(0,0,0,0.4) 65%, rgba(0,0,0,0) 100%)',
                WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.85) 35%, rgba(0,0,0,0.4) 65%, rgba(0,0,0,0) 100%)',
              }}
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-transparent to-transparent group-hover:from-[#faf8f5]/95 pointer-events-none" />
          </div>
        )}

        <div className="flex items-center gap-3.5 min-w-0 flex-1 relative z-10">
          {item.metadata?.favicon_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={item.metadata.favicon_url}
              alt=""
              className="w-5 h-5 rounded-xs object-contain shrink-0"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            renderIcon()
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[#171711] group-hover:text-black truncate tracking-tight">
                {title}
              </h4>
              {hasAttachments && (
                <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[10px] font-bold bg-[#e0f2fe] text-[#0369a1] shrink-0">
                  <Paperclip className="w-2.5 h-2.5" />
                  <span>{attachments.length}</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-[#9e9b92]">
              {domain && <span className="font-semibold text-[#6c6b63]">{domain}</span>}
              {domain && <span>•</span>}
              <span>{timeAgo}</span>
              {/* Collection Badges */}
              {item.collections && item.collections.length > 0 && (
                <>
                  <span>•</span>
                  <div className="inline-flex items-center gap-1">
                    {item.collections.slice(0, 2).map((col) => (
                      <span
                        key={col.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollectionModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[var(--accent)]/60 hover:bg-[var(--accent)] text-[#171711] border border-[#d0db84] transition-colors cursor-pointer"
                        title={`In collection: ${col.name} (Click to manage)`}
                      >
                        <Folder className="w-2.5 h-2.5 text-[#171711]" />
                        <span className="max-w-[70px] truncate">{col.name}</span>
                      </span>
                    ))}
                    {item.collections.length > 2 && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollectionModalOpen(true);
                        }}
                        className="px-1 py-0.2 rounded-full text-[9px] font-bold bg-[#ebe7dc] text-[#6c6b63] cursor-pointer"
                        title="Click to manage collections"
                      >
                        +{item.collections.length - 2}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-1 shrink-0 relative z-10 bg-white/80 backdrop-blur-xs px-1.5 py-0.5 rounded-xl border border-[#e4e0d5]/40 shadow-2xs"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Star Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setFavorite(item.id, !item.favorite);
            }}
            title={item.favorite ? 'Unstar' : 'Star'}
            className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
              item.favorite
                ? 'text-amber-500 hover:bg-amber-50'
                : 'text-[#9e9b92] hover:text-[#171711] hover:bg-[#ebe7dc]/60'
            }`}
          >
            <Star className={`w-4 h-4 ${item.favorite ? 'fill-amber-500' : ''}`} />
          </button>

          {/* Status Actions: Keep / Archive / Inbox */}
          {(item.status === 'inbox' || item.status === 'deferred') ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                keepItem(item.id);
              }}
              title="Keep in Library"
              className="p-1.5 rounded-xl text-[#9e9b92] hover:text-[#171711] hover:bg-[var(--accent)] transition-colors cursor-pointer"
            >
              <CheckCircle className="w-4 h-4" />
            </button>
          ) : item.status === 'saved' ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                archiveItem(item.id);
              }}
              title="Archive"
              className="p-1.5 rounded-xl text-[#9e9b92] hover:text-[#171711] hover:bg-[#ebe7dc]/60 transition-colors cursor-pointer"
            >
              <Archive className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                markUnseen(item.id);
              }}
              title="Move back to Inbox"
              className="p-1.5 rounded-xl text-[#9e9b92] hover:text-[#171711] hover:bg-[var(--accent)] transition-colors cursor-pointer"
            >
              <CheckCircle className="w-4 h-4 text-[#171711]" />
            </button>
          )}

          {/* Add to Collection Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setCollectionModalOpen(true);
            }}
            title="Add to Collection"
            className="p-1.5 rounded-xl text-[#9e9b92] hover:text-[#171711] hover:bg-[#ebe7dc]/60 transition-colors cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
          </button>

          {/* External URL Link */}
          {item.url && (
            <a
              href={destinationUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              title="Open Link"
              className="p-1.5 rounded-xl text-[#9e9b92] hover:text-[#171711] hover:bg-[#ebe7dc]/60 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          {/* Dropdown Menu */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!menuOpen);
              }}
              className="p-1.5 rounded-xl text-[#9e9b92] hover:text-[#171711] hover:bg-[#ebe7dc]/60 transition-colors cursor-pointer"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                  }}
                />
                <div
                  className="absolute right-0 bottom-full mb-1 z-20 w-48 rounded-2xl bg-white border border-[#e4e0d5] shadow-xl py-1.5 text-xs font-semibold animate-in fade-in"
                  onClick={(e) => e.stopPropagation()}
                >
                  <RescheduleAction item={item} />
                      {item.type === 'task' && item.status !== 'archived' && <button className="w-full px-3.5 py-2 text-left hover:bg-[#ebe7dc]/50" onClick={event => { event.stopPropagation(); setMenuOpen(false); void archiveItem(item.id); }}>✓ Done</button>}
                      {/* Keep / Status action in menu */}
                  {(item.status === 'inbox' || item.status === 'deferred') ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        keepItem(item.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#171711] hover:bg-[#ebe7dc]/50 transition-colors text-left cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-[#171711]" />
                      <span>Keep in Library</span>
                    </button>
                  ) : item.status === 'saved' ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        archiveItem(item.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#171711] hover:bg-[#ebe7dc]/50 transition-colors text-left cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5 text-[#6c6b63]" />
                      <span>Archive</span>
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        markUnseen(item.id);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#171711] hover:bg-[#ebe7dc]/50 transition-colors text-left cursor-pointer"
                    >
                      <Inbox className="w-3.5 h-3.5 text-[#171711]" />
                      <span>Move to Inbox</span>
                    </button>
                  )}

                  {/* Add to Collection in menu */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      setCollectionModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#171711] hover:bg-[#ebe7dc]/50 transition-colors text-left cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-[#0369a1]" />
                    <span>Add to Collection…</span>
                  </button>

                  {/* Copy Link / Content */}
                  <button
                    onClick={handleCopy}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#171711] hover:bg-[#ebe7dc]/50 transition-colors text-left cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#6c6b63]" />
                        <span>Copy {item.url ? 'Link' : 'Text'}</span>
                      </>
                    )}
                  </button>

                  {/* View Details */}
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      router.push(`/item/${item.id}`);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[#171711] hover:bg-[#ebe7dc]/50 transition-colors text-left cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#6c6b63]" />
                    <span>View Details</span>
                  </button>

                  <div className="my-1 border-t border-[#e4e0d5]" />

                  {/* Delete */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                      if (confirm('Delete this item?')) {
                        deleteItem(item.id);
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add To Collection Modal */}
      <AddToCollectionModal
        item={item}
        isOpen={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
      />
    </>
  );
}
