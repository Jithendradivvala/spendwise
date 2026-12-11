import { useEffect, useState } from "react";
import { Bell, ShieldCheck, X, PauseCircle, PlayCircle, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import {
  NativeNotificationBridge,
  checkNotificationAccess,
  flushOfflineDrafts,
  getOfflineQueueCount,
  isCapacitorAndroid,
  isMonitoringPaused,
  requestNotificationSettings,
  setMonitoringPaused,
  submitNotificationToBackend,
  syncNativeAuthToken,
} from "../services/androidNotificationBridge.js";

const DISMISSED_KEY = "spendwise_notif_prompt_dismissed_v1";

const notifyDraftsUpdated = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("spendwise:drafts-updated"));
  }
};

const NotificationPermissionPrompt = () => {
  const [isAndroid] = useState(() => isCapacitorAndroid());
  const [granted, setGranted] = useState(true);
  const [paused, setPaused] = useState(() => isMonitoringPaused());
  const [queuedCount, setQueuedCount] = useState(() => getOfflineQueueCount());
  const [showPrompt, setShowPrompt] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    let listenerHandle = null;

    const inspectAccess = async () => {
      if (!isAndroid) return;
      await syncNativeAuthToken();
      const status = await checkNotificationAccess();
      if (!active) return;
      setGranted(Boolean(status?.granted));

      const dismissed =
        typeof window !== "undefined" &&
        window.sessionStorage.getItem(DISMISSED_KEY) === "true";

      if (!status?.granted && !dismissed) {
        setShowPrompt(true);
      }

      const flushed = await flushOfflineDrafts();
      if (!active) return;
      setQueuedCount(getOfflineQueueCount());
      if (flushed.synced > 0) {
        toast.success(`Synced ${flushed.synced} offline transaction draft(s)`);
        notifyDraftsUpdated();
      }
if (typeof NativeNotificationBridge?.addListener === "function") {
        listenerHandle = await NativeNotificationBridge.addListener(
          "transactionNotificationReceived",
          async (event) => {
            if (!active) return;
            const combinedText = [event?.title, event?.rawMessage].filter(Boolean).join(" - ");
            const parsedTimestamp =
              typeof event?.timestamp === "number"
                ? new Date(event.timestamp).toISOString()
                : event?.timestamp || new Date().toISOString();

            try {
              const result = await submitNotificationToBackend({
                rawMessage: combinedText,
                sourceApp: event?.sourceApp || "android_notification",
                timestamp: parsedTimestamp,
                deviceId: "android-companion",
              });
              setQueuedCount(getOfflineQueueCount());
              if (result?.queuedOffline) {
                toast.info("Transaction queued offline; will sync when online");
              } else {
                notifyDraftsUpdated();
              }
            } catch (err) {
              console.error("Failed to submit notification draft:", err?.response?.data || err);
            }
          }
        );
      }
    };

    inspectAccess();

    const handleOnline = async () => {
      const result = await flushOfflineDrafts();
      if (!active) return;
      setQueuedCount(getOfflineQueueCount());
      if (result.synced > 0) {
        toast.success(`Synced ${result.synced} offline transaction draft(s)`);
        notifyDraftsUpdated();
      }
    };

    window.addEventListener("online", handleOnline);
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      if (listenerHandle && typeof listenerHandle.remove === "function") {
        listenerHandle.remove();
      }
    };
  }, [isAndroid]);

  const handleEnableAccess = async () => {
    await requestNotificationSettings();
    const status = await checkNotificationAccess();
    setGranted(Boolean(status?.granted));
    if (status?.granted) {
      setShowPrompt(false);
      toast.success("Notification access enabled for SpendWise");
    }
  };

  const handleDismissPrompt = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(DISMISSED_KEY, "true");
    }
    setShowPrompt(false);
  };

  const handleTogglePause = () => {
    const next = setMonitoringPaused(!paused);
    setPaused(next);
    toast.info(next ? "Notification monitoring paused" : "Notification monitoring resumed");
  };

  const handleManualSync = async () => {
    try {
      setSyncing(true);
      const res = await flushOfflineDrafts();
      setQueuedCount(getOfflineQueueCount());
      if (res.synced > 0) {
        toast.success(`Synced ${res.synced} queued draft(s)`);
        notifyDraftsUpdated();
      } else {
        toast.info("No offline drafts waiting to sync");
      }
    } finally {
      setSyncing(false);
    }
  };

  if (!isAndroid) return null;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              granted && !paused ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            UPI Alert Listener: {granted ? (paused ? "Paused" : "Active") : "Permission Needed"}
          </span>
          {queuedCount > 0 && (
            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {queuedCount} offline queued
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {queuedCount > 0 && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
              <span>Sync Now</span>
            </button>
          )}
          {!granted && (
            <button
              type="button"
              onClick={() => setShowPrompt(true)}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
            >
              Allow Messages / Alerts
            </button>
          )}
          {granted && (
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {paused ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {showPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 dark:text-emerald-400">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Enable Payment Alert Access
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Automatic UPI & bank draft detection
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissPrompt}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <p>
                SpendWise uses Android Notification Listener access to detect UPI and bank
                transaction alerts and turn them into <strong>pending drafts</strong> for you to
                confirm, edit, or dismiss.
              </p>
              <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] dark:bg-slate-950">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  OTPs, passwords, and unrelated messages are ignored. Drafts never enter your
                  official transactions until you confirm them, and you can pause or disconnect
                  anytime.
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleDismissPrompt}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Not Now
              </button>
              <button
                type="button"
                onClick={handleEnableAccess}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Open Notification Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default NotificationPermissionPrompt;