export type CaptureSource = 'manual' | 'androidShare' | 'iosShare' | 'browserExtension' | 'desktopQuickCapture' | 'api';
export type CaptureKind = 'page' | 'link' | 'highlight' | 'social';
export type Capture = {
  captureId?: string;
  kind?: CaptureKind;
  url?: string;
  canonicalUrl?: string;
  text?: string;
  markdown?: string;
  author?: string;
  publishedAt?: string;
  truncated?: boolean;
  title?: string;
  description?: string;
  previewImageUrl?: string;
  faviconUrl?: string;
  siteName?: string;
  os?: string;
  selector?: { exact?: string; before?: string; after?: string };
  source: CaptureSource;
  createdAt: string;
  returnAt?: string | null;
  detailed?: boolean;
  collectionId?: string;
  newCollection?: string;
};
export type CaptureResult = {
  local?: boolean;
  id?: string;
  status: 'saved' | 'queued' | 'needsAuth' | 'proRequired' | 'error';
  reason?: 'network' | 'server' | 'proRequired' | 'invalid';
};
export type QueuedCapture = { userId: string; capture: Capture };

export type CaptureCollection = { id: string; name: string };
export type CaptureOptions = { status: 'ready' | 'offline' | 'needsAuth' | 'local'; collections: CaptureCollection[]; accountId?: string; remoteAI?: boolean };
export type CaptureSuggestion = { collection: string; schedule: 'today' | 'tomorrow' | 'weekend' | 'someday'; reasoning: string; nextStep?: string; remote: boolean };
