import { isLocalMode, LOCAL_ORIGIN } from '../lib/local-library';
import {
  cancelConnectionRequest,
  connectLaterBox,
  disconnectLaterBox,
  getAccessToken,
} from "../lib/auth";
import { flushQueue, saveCapture } from "../lib/capture";
import { openSaveSheet } from '../lib/save-sheet';
import { captureFromPage, getPageContext, type PageContext } from "../lib/page";
import { getConnectedUserId } from "../lib/storage";
import { browser } from "../platform/api";
import { browserCapabilities } from "../platform";

const pageCard = document.querySelector<HTMLElement>("#page-card");
const domainElement = document.querySelector<HTMLElement>("#domain")!;
const titleElement = document.querySelector<HTMLElement>("#title")!;
const urlElement = document.querySelector<HTMLElement>("#url")!;
const highlightPanel = document.querySelector<HTMLElement>("#highlight")!;
const selectionElement = document.querySelector<HTMLElement>("#selection")!;
const saveSelectionButton = document.querySelector<HTMLButtonElement>("#save-selection")!;
const disconnectedPanel = document.querySelector<HTMLElement>("#disconnected")!;
const connectedPanel = document.querySelector<HTMLElement>("#connected")!;
const connectButton = document.querySelector<HTMLButtonElement>("#connect")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save")!;
const disconnectButton = document.querySelector<HTMLButtonElement>("#disconnect")!;
const openButton = document.querySelector<HTMLButtonElement>("#open-laterbox")!;
const permissionNote = document.querySelector<HTMLElement>("#highlight-permission")!;
const enableHighlightingButton = document.querySelector<HTMLButtonElement>("#enable-highlighting")!;
const statusElement = document.querySelector<HTMLElement>("#status")!;

const SITE_ACCESS_PATTERNS = ["http://*/*", "https://*/*"];

let page: PageContext = { url: "", title: "", selection: "" };
let activeTabId: number | undefined;

void initialize();

async function initialize(): Promise<void> {
  await refreshActivePage();
  await updateConnectionState();
  await refreshHighlightPermission();


  browser.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local" && ["accessToken", "connectedUserId", "hasProPlan", "pendingConnection", "captureMode"].some(key => key in changes)) {
      void updateConnectionState();
    }
  });
}

async function refreshActivePage(): Promise<void> {
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id === undefined) {
    activeTabId = undefined;
    page = { url: "", title: "", selection: "" };
    renderPage();
    return;
  }
  activeTabId = tab.id;
  page = await getPageContext(tab.id, {
    url: tab.url ?? "",
    title: tab.title ?? "",
    selection: "",
  });
  renderPage();
}

function renderPage(): void {
  titleElement.textContent = page.title || "Current page";
  urlElement.textContent = page.url;
  domainElement.textContent = domainFor(page.url);
  if (page.selection) {
    selectionElement.textContent = page.selection;
  } else {
    selectionElement.textContent = "";
  }
}

browser.tabs.onActivated.addListener(() => void refreshActivePage());
browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (tabId !== activeTabId) return;
  if (changeInfo.url || changeInfo.title || changeInfo.status === "complete") {
    void refreshActivePage();
  }
});
browser.windows.onFocusChanged.addListener(() => void refreshActivePage());
window.addEventListener("focus", () => void refreshActivePage());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void refreshActivePage();
});

connectButton.addEventListener("click", () => void connect());
saveButton.addEventListener("click", () => void savePage());
saveSelectionButton.addEventListener("click", () => void saveSelection());
disconnectButton.addEventListener("click", () => void disconnect());
openButton.addEventListener("click", async () => {
  const webUrl = await isLocalMode() ? LOCAL_ORIGIN : import.meta.env.VITE_LATERBOX_WEB_URL ?? "";
  if (webUrl) void browser.tabs.create({ url: `${webUrl}/inbox` });
});

enableHighlightingButton.addEventListener("click", () => void enableHighlighting());

async function refreshHighlightPermission(): Promise<void> {
  const granted = await browser.permissions.contains({ origins: SITE_ACCESS_PATTERNS });
  permissionNote.hidden = granted;
}

async function enableHighlighting(): Promise<void> {
  enableHighlightingButton.disabled = true;
  try {
    const granted = await browser.permissions.request({ origins: SITE_ACCESS_PATTERNS });
    permissionNote.hidden = granted;
    setStatus(
      granted
        ? "Precise highlighting enabled."
        : "Precise highlighting stays off.",
      granted ? "success" : "error",
    );
  } catch {
    setStatus("Could not enable precise highlighting.", "error");
  } finally {
    enableHighlightingButton.disabled = false;
  }
}

async function updateConnectionState(): Promise<void> {
  const token = await getAccessToken();
  const userId = await getConnectedUserId();
  const connected = token.startsWith("lb_ext_") && userId.length > 0;

  if (pageCard) pageCard.hidden = !connected;
  if (highlightPanel) highlightPanel.hidden = !connected || !page.selection;

  disconnectedPanel.hidden = connected;
  connectedPanel.hidden = !connected;
  if (connected) {
    const flushed = await flushQueue();
    if (flushed > 0) setStatus(`Synced ${flushed} queued capture${flushed === 1 ? "" : "s"}.`);
  }
}

async function connect(): Promise<void> {
  connectButton.disabled = true;
  setStatus("Opening LaterBox...");
  try {
    await browser.storage.local.set({ captureMode: "account" });
    await connectLaterBox();
    await updateConnectionState();
    setStatus("Complete account approval in the opened tab.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Connection cancelled.", "error");
  } finally {
    connectButton.disabled = false;
  }
}

async function disconnect(): Promise<void> {
  disconnectButton.disabled = true;
  await disconnectLaterBox();
  await updateConnectionState();
  setStatus("Disconnected from LaterBox.");
  disconnectButton.disabled = false;
}

async function savePage(): Promise<void> {
  const token = await getAccessToken();
  const userId = await getConnectedUserId();
  if (!token || !userId) {
    setStatus("Please sign in to LaterBox to save.", "error");
    await updateConnectionState();
    return;
  }

  if (browserCapabilities.isRestrictedUrl(page.url)) {
    setStatus("This page cannot be captured.", "error");
    return;
  }
  saveButton.disabled = true;
  setStatus("");
  const result=await openSaveSheet(captureFromPage(page));
  saveButton.disabled=false;
  if(result)await showResult(result, saveButton);
}

async function saveSelection(): Promise<void> {
  const token = await getAccessToken();
  const userId = await getConnectedUserId();
  if (!token || !userId) {
    setStatus("Please sign in to LaterBox to save.", "error");
    await updateConnectionState();
    return;
  }

  if (!page.selection || browserCapabilities.isRestrictedUrl(page.url)) return;
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id === undefined) return;
  saveSelectionButton.disabled = true;
  setStatus("");
  try {
    const result=await openSaveSheet(captureFromPage(page,"highlight"));
    saveSelectionButton.disabled=false;
    if(result)await showResult(result, saveSelectionButton);
  } catch {
    saveSelectionButton.disabled = false;
    setStatus("No text is selected.", "error");
  }
}

async function showResult(
  result: Awaited<ReturnType<typeof saveCapture>>,
  button: HTMLButtonElement,
): Promise<void> {
  if (result.status === "saved") {
    setStatus("Saved to LaterBox.", "success");
  } else if (result.status === "needsAuth") {
    await updateConnectionState();
    setStatus("Sign in to LaterBox to save.", "error");
    button.disabled = false;
  } else if (result.status === "error") {
    setStatus("Could not save this content. Reload the page and try again.", "error");
    button.disabled = false;
  } else {
    setStatus(
      result.reason === "server"
        ? "Capture service unavailable. Will retry automatically."
        : "Offline. Will sync to your account when online.",
    );
    button.disabled = false;
  }
}

function setStatus(message: string, kind?: "success" | "error"): void {
  statusElement.textContent = message;
  statusElement.className = kind ? `status ${kind}` : "status";
}

function domainFor(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toUpperCase();
  } catch {
    return "CURRENT PAGE";
  }
}
