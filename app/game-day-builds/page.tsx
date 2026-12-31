"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Bell, CheckCircle2, RefreshCw } from "lucide-react";
import styles from "./builds.module.css";

type MenuItem = { id: string; name: string; readyAt: string | null; quantity: number | null };
type BuildEvent = { id: string; name: string; date: string };
type Mode = "loading" | "install" | "unsupported" | "denied" | "ready" | "registered" | "error";

async function request<T>(action: string, body?: unknown): Promise<T> {
  const result = await fetch("/api/game-day-builds/" + action, body === undefined
    ? { cache: "no-store" }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const data = await result.json().catch(() => ({}));
  if (!result.ok) throw new Error(data.error || "Connection failed. Try again.");
  return data;
}

function vapidKey(key: string) {
  const padded = key.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - key.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function installedOnIOS() {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches;
  return { ios, standalone };
}

export default function GameDayBuilds() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [event, setEvent] = useState<BuildEvent | null>(null);
  const [synced, setSynced] = useState("");
  const [menuError, setMenuError] = useState("");
  const [mode, setMode] = useState<Mode>("loading");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const reg = useRef<ServiceWorkerRegistration | null>(null);
  const key = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sub = useRef<PushSubscription | null>(null);
  const refreshInFlight = useRef(false);
  const setupInFlight = useRef(false);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    try {
      const j = await request<{ menu: MenuItem[]; event: BuildEvent | null }>("state");
      if (!alive.current) return;
      setMenu(j.menu);
      setEvent(j.event ?? null);
      setSynced(new Date().toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }) + " ET");
      setMenuError("");
    } catch {
      if (alive.current) setMenuError("Unable to sync. Tap Refresh to retry.");
    } finally { refreshInFlight.current = false; }
  }, []);

  const setup = useCallback(async () => {
    if (setupInFlight.current) return;
    setupInFlight.current = true;
    setMode("loading"); setNotice("");
    try {
      const { ios, standalone } = installedOnIOS();
      if (ios && !standalone) { setMode("install"); return; }
      if (!window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setMode("unsupported"); return;
      }
      if (Notification.permission === "denied") { setMode("denied"); return; }
      const [config] = await Promise.all([
        request<{ publicKey: string }>("push-config"),
        navigator.serviceWorker.register("/stadium-ops-sw.js", { scope: "/" }),
      ]);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        reg.current = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Notification setup timed out. Try again.")), 12000); }),
        ]);
      } finally { if (timer) clearTimeout(timer); }
      key.current = vapidKey(config.publicKey);
      sub.current = await reg.current.pushManager.getSubscription();
      if (sub.current && Notification.permission === "granted") {
        // Restore only devices that already opted in; do not request permission automatically.
        try {
          await request("subscribe", sub.current.toJSON());
          if (alive.current) setMode("registered");
        } catch (err) {
          if (alive.current) { setMode("ready"); setNotice(err instanceof Error ? err.message : "Tap Enable notifications to try again."); }
        }
      } else if (alive.current) setMode("ready");
    } catch (err) {
      if (alive.current) { setMode("error"); setNotice(err instanceof Error ? err.message : "Couldn't prepare notifications. Try again."); }
    } finally { setupInFlight.current = false; }
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh(); setup();
    const interval = window.setInterval(refresh, 5000);
    const resume = () => {
      if (document.visibilityState === "visible") { refresh(); }
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", refresh);
    return () => {
      alive.current = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", refresh);
    };
  }, [refresh, setup]);

  async function enable() {
    if (busy || !reg.current || !key.current) return;
    setBusy(true); setNotice("");
    try {
      // Subscribe immediately from the user's tap, rather than fetching keys first
      // or requesting permission in a background task (iOS requires user activation).
      const subscription = sub.current || await reg.current.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: key.current,
      });
      sub.current = subscription;
      await request("subscribe", subscription.toJSON());
      setMode("registered");
    } catch (err) {
      if (Notification.permission === "denied") { setMode("denied"); }
      else { setMode("ready"); setNotice(err instanceof Error ? err.message : "Notifications could not be enabled. Try again."); }
    } finally { setBusy(false); }
  }

  async function disable() {
    if (busy || !sub.current) return;
    setBusy(true); setNotice("");
    try {
      await request("unsubscribe", { endpoint: sub.current.endpoint });
      await sub.current.unsubscribe();
      sub.current = null;
      setMode("ready");
    } catch (err) { setNotice(err instanceof Error ? err.message : "Unable to turn off notifications. Try again."); }
    finally { setBusy(false); }
  }

  const readyCount = menu.filter(i => !!i.readyAt).length;
  return (
    <main className={styles.shell}>
      <div className={styles.brand}>STADIUM <strong>OPS</strong></div>
      <a className="back-button persistent-back" href="/?section=suites"><ArrowLeft size={18} aria-hidden="true"/> Back</a>
      <h1 className={styles.title}>Game Day Builds</h1>
      <section className={styles.panel} aria-label="Current event">
        <div className={styles.flex}><h2>Game Day Event</h2><span className={styles.status + (event ? " " + styles.on : "")}>{event ? "Live" : synced ? "No Active Event" : "Connecting…"}</span></div>
        {event ? <><h3 className={styles.eventName}>{event.name}</h3><p className={styles.instructions}>{new Date(event.date + "T12:00:00Z").toLocaleDateString("en-US", {timeZone:"America/New_York",weekday:"long",month:"long",day:"numeric",year:"numeric"})}</p></> :
          <p className={styles.instructions}>{menuError || (synced ? "Waiting for the chef to open the next event. Phone notifications remain available." : "Checking the current event…")}</p>}
      </section>
      <section className={styles.panel} aria-labelledby="notification-title">
        <div className={styles.flex}>
          <h2 id="notification-title"><Bell size={19} aria-hidden="true" style={{verticalAlign:"middle",marginRight:7}}/>Phone notifications</h2>
          <span className={styles.status + (mode === "registered" ? " " + styles.on : "")}>{mode === "registered" ? "Registered" : mode === "loading" ? "Connecting…" : mode === "denied" ? "Blocked" : "Not registered"}</span>
        </div>
        {mode === "install" ? (
          <div className={styles.instructions}>
            <strong>First, add Stadium Ops to your Home Screen.</strong>
            <ol>
              <li>Open <strong>Stadium Ops in Safari</strong> (not inside a text or email preview).</li>
              <li>Tap Share, then <strong>Add to Home Screen</strong>. Turn on Open as Web App if shown.</li>
              <li>Open the Stadium Ops icon, go to Suites → Game Day Builds, and tap Enable notifications.</li>
            </ol>
          </div>
        ) : mode === "unsupported" ? (
          <p className={styles.instructions}>This browser does not support push notifications. On iPhone or iPad, open Stadium Ops in Safari and add it to your Home Screen. On Android, open the link in Chrome.</p>
        ) : mode === "denied" ? (
          <>
            <p className={styles.instructions}>Notifications are blocked. Open your device notification settings, allow notifications for Stadium Ops, then reopen this app.</p>
            <button className={styles.secondary} onClick={setup}>Check again</button>
          </>
        ) : mode === "registered" ? (
          <>
            <p className={styles.instructions}><CheckCircle2 size={16} style={{verticalAlign:"middle",marginRight:5}} aria-hidden="true"/> This device is registered for food-ready alerts, even when the app is closed.</p>
            <div className={styles.actions}><button className={styles.secondary} onClick={disable} disabled={busy}>{busy ? "Turning off…" : "Turn off notifications"}</button></div>
          </>
        ) : mode === "ready" ? (
          <>
            <p className={styles.instructions}>Enable alerts on this device when the chef marks a batch ready.</p>
            <div className={styles.actions}><button className={styles.primary} onClick={enable} disabled={busy}>{busy ? "Registering…" : "Enable notifications"}</button></div>
          </>
        ) : mode === "error" ? (
          <div className={styles.actions}><button className={styles.secondary} onClick={setup}>Retry notification setup</button></div>
        ) : <p className={styles.instructions}>Preparing notification setup…</p>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {mode !== "registered" && <a className={styles.standalone} href="/api/hub/launch/food-team" rel="noreferrer">Already receiving alerts? Open the original Food Ready app.</a>}
      </section>
      {event && <><section className={styles.panel + " " + styles.summary}>
        <div className={styles.flex}><h2>Menu status</h2><span className={styles.count}>{readyCount} / {menu.length || "—"} ready</span></div>
        <div className={styles.progress} aria-hidden="true"><span style={{width: menu.length ? (readyCount / menu.length * 100) + "%" : "0%"}}/></div>
        <div className={styles.flex}><span className={styles.sync}>{menuError || (synced ? "Synced " + synced + " · Auto updates" : "Connecting…")}</span><button className={styles.secondary} onClick={refresh}><RefreshCw size={15} aria-hidden="true" style={{verticalAlign:"middle",marginRight:5}}/>Refresh</button></div>
      </section>
      <div className={styles.menu} aria-label="Menu items" aria-busy={!menu.length && !menuError}>
        {menu.map(item => {
          const ready = !!item.readyAt;
          return <article className={styles.item + (ready ? " " + styles.itemReady : "")} key={item.id}>
            <div><h3>{item.name}</h3>{ready && <small>Ready at {new Date(item.readyAt!).toLocaleTimeString("en-US", {timeZone:"America/New_York",hour:"numeric",minute:"2-digit"})} ET</small>}</div>
            <span className={styles.status}>{ready ? "✓ Ready" + (item.quantity != null ? " · Qty " + item.quantity : "") : "Preparing"}</span>
          </article>;
        })}
      </div></>}
      {!event && <button className={styles.secondary} onClick={refresh}><RefreshCw size={15} aria-hidden="true" style={{verticalAlign:"middle",marginRight:5}}/>Refresh Event</button>}
    </main>
  );
}
