"use client";

import { useEffect } from "react";

const HOLD_MS = 280;
const FLASH_MS = 480;
const NAV_TARGETS = "a[href], summary, button.open-button, button.ops-food-open, button.persistent-back, button[data-ops-tap-nav]";

/**
 * Highlight real navigation gestures before a screen can disappear.
 * Only navigation is deferred; form submits, file/camera pickers, downloads,
 * and native disclosure toggles keep their usual activation behavior.
 */
export function installOpsTapFeedback(doc: Document = document) {
  const win = doc.defaultView;
  if (!win) return () => {};
  let highlighted: HTMLElement | null = null;
  let launchTimer: number | undefined;
  let clearTimer: number | undefined;
  let replaying = false;
  const clearHighlight = () => {
    highlighted?.removeAttribute("data-ops-tap-highlight");
    highlighted = null;
    if (clearTimer !== undefined) win.clearTimeout(clearTimer);
    clearTimer = undefined;
  };
  const cancel = () => {
    if (launchTimer !== undefined) win.clearTimeout(launchTimer);
    launchTimer = undefined;
    clearHighlight();
  };

  function onClick(event: MouseEvent) {
    if (replaying || !event.isTrusted || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const element = event.target instanceof Element ? event.target.closest<HTMLElement>(NAV_TARGETS) : null;
    if (!element || element.matches(":disabled, [aria-disabled='true']")) return;

    const anchor = element instanceof HTMLAnchorElement ? element : null;
    // Preserve browser-specific handling for downloads, phone/mail links and fragments.
    if (anchor && (anchor.hasAttribute("download") || !/^https?:$/.test(anchor.protocol) ||
        anchor.getAttribute("href")?.startsWith("#"))) return;

    // A full card is easier to identify in a recording than its small OPEN button.
    const card = element.closest<HTMLElement>(".tool-card, .food-safety-banner") || element;
    cancel();
    highlighted = card;
    card.setAttribute("data-ops-tap-highlight", "");
    clearTimer = win.setTimeout(clearHighlight, FLASH_MS);

    // Disclosure headers remain on-screen, so the native expand/collapse can happen now.
    if (element.matches("summary")) return;
    if (!event.cancelable) return;

    // Give the highlight enough time to be recorded, then activate the original
    // element so link targets, referrer settings and existing click handlers are kept.
    event.preventDefault();
    event.stopImmediatePropagation();
    launchTimer = win.setTimeout(() => {
      launchTimer = undefined;
      if (!element.isConnected || element.matches(":disabled, [aria-disabled='true']")) return;
      replaying = true;
      try { element.click(); } finally { replaying = false; }
    }, HOLD_MS);
  }
  doc.addEventListener("click", onClick, true);
  win.addEventListener("pagehide", cancel);
  return () => {
    cancel();
    doc.removeEventListener("click", onClick, true);
    win.removeEventListener("pagehide", cancel);
  };
}

export default function OpsTapFeedback() {
  useEffect(() => installOpsTapFeedback(), []);
  return null;
}
