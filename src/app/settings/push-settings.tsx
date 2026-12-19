"use client";

import { useEffect, useState } from "react";
import { sendResultSchema } from "@/contracts/push";

type Status =
  | { kind: "checking" }
  | { kind: "unsupported" }
  | { kind: "blocked" }
  | { kind: "off" }
  | { kind: "on"; subscription: PushSubscription };

function base64UrlToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padded = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

export function PushSettings({ vapidPublicKey }: { vapidPublicKey: string }) {
  const [status, setStatus] = useState<Status>({ kind: "checking" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !vapidPublicKey) {
        setStatus({ kind: "unsupported" });
        return;
      }
      if (Notification.permission === "denied") {
        setStatus({ kind: "blocked" });
        return;
      }
      const existing = await (await registration()).pushManager.getSubscription();
      setStatus(existing ? { kind: "on", subscription: existing } : { kind: "off" });
    })().catch(() => setStatus({ kind: "unsupported" }));
  }, [vapidPublicKey]);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus({ kind: permission === "denied" ? "blocked" : "off" });
        return;
      }
      const subscription = await (await registration()).pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(vapidPublicKey),
      });
      const response = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error("save failed");
      setStatus({ kind: "on", subscription });
    } catch {
      setMessage("Couldn't turn on notifications. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (status.kind !== "on") return;
    setBusy(true);
    setMessage(null);
    try {
      const { endpoint } = status.subscription;
      await status.subscription.unsubscribe();
      await fetch("/api/push/subscriptions", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      setStatus({ kind: "off" });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/push/test", { method: "POST" });
      const result = sendResultSchema.parse(await response.json());
      setMessage(`Sent to ${result.sent} device${result.sent === 1 ? "" : "s"}.`);
    } catch {
      setMessage("Couldn't send a test notification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {status.kind === "checking" && <p className="text-zinc-500">Checking this device…</p>}
      {status.kind === "unsupported" && (
        <p className="text-zinc-600">This browser can&apos;t receive push notifications.</p>
      )}
      {status.kind === "blocked" && (
        <p className="text-zinc-600">Notifications are blocked for this site. Allow them in the browser&apos;s site settings.</p>
      )}
      {status.kind === "off" && (
        <>
          <p className="text-zinc-600">Get a reminder at 8:30am on days with Plants to water.</p>
          <button onClick={enable} disabled={busy} className="self-start rounded-full bg-green-700 px-4 py-2 font-medium text-white disabled:opacity-50">
            Turn on for this device
          </button>
        </>
      )}
      {status.kind === "on" && (
        <>
          <p className="text-zinc-600">Notifications are on for this device.</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={sendTest} disabled={busy} className="rounded-full bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-50">
              Send test notification
            </button>
            <button onClick={disable} disabled={busy} className="rounded-full border border-zinc-300 px-4 py-2 font-medium disabled:opacity-50">
              Turn off
            </button>
          </div>
        </>
      )}
      {message && (
        <p aria-live="polite" className="text-sm text-zinc-700">
          {message}
        </p>
      )}
    </div>
  );
}
