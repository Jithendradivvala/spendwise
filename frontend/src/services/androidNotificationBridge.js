import { registerPlugin } from "@capacitor/core";
import api from "./api.js";

const OFFLINE_QUEUE_KEY = "spendwise_offline_draft_queue_v1";
const PAUSED_KEY = "spendwise_monitoring_paused_v1";

export const NativeNotificationBridge = registerPlugin("NotificationListener", {
  web: {
    async isPermissionGranted() {
      return { granted: false, platform: "web" };
    },
    async openNotificationSettings() {
      return { opened: false, platform: "web" };
    },
    async getRecentNotifications() {
      return { notifications: [] };
    },
    async addListener() {
      return { remove: async () => {} };
    },
  },
});

export const isCapacitorAndroid = () => {
  if (typeof window === "undefined") return false;
  const cap = window.Capacitor;
  return Boolean(cap && typeof cap.getPlatform === "function" && cap.getPlatform() === "android");
};

export const isMonitoringPaused = () => {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(PAUSED_KEY) === "true";
};

export const setMonitoringPaused = (paused) => {
  if (typeof window === "undefined") return false;
  window.localStorage.setItem(PAUSED_KEY, String(Boolean(paused)));
  return Boolean(paused);
};

export const checkNotificationAccess = async () => {
  if (!isCapacitorAndroid()) {
    return { granted: false, platform: "web" };
  }
  try {
    return await NativeNotificationBridge.isPermissionGranted();
  } catch {
    return { granted: false, platform: "android" };
  }
};

export const requestNotificationSettings = async () => {
  if (!isCapacitorAndroid()) return { opened: false };
  return NativeNotificationBridge.openNotificationSettings();
};

const readOfflineQueue = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeOfflineQueue = (items) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(-100)));
};

export const getOfflineQueueCount = () => readOfflineQueue().length;

const containsSensitiveAuthText = (text = "") => {
  return /\b(otp|one\s*time\s*password|pin\s*is|password|cvv|mpin|atm\s*pin)\b/i.test(text);
};

export const enqueueDraftPayload = (payload) => {
  const textCheck = `${payload?.rawMessage || ""} ${payload?.message || ""}`;
  if (containsSensitiveAuthText(textCheck)) {
    return { skipped: true, reason: "sensitive_auth_text" };
  }

  const queue = readOfflineQueue();
  const dedupeKey =
    payload?.notificationKey ||
    `${payload?.sourceApp || ""}|${payload?.timestamp || ""}|${textCheck.trim().slice(0, 80)}`;

  if (queue.some((entry) => entry.dedupeKey === dedupeKey)) {
    return { queued: false, duplicate: true };
  }

  queue.push({
    dedupeKey,
    payload,
    queuedAt: new Date().toISOString(),
  });
  writeOfflineQueue(queue);
  return { queued: true, duplicate: false };
};

export const flushOfflineDrafts = async () => {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: 0, remaining: getOfflineQueueCount(), offline: true };
  }

  const queue = readOfflineQueue();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0, offline: false };
  }

  const remaining = [];
  let synced = 0;

  for (const item of queue) {
    try {
      await api.post("/transaction-drafts", item.payload);
      synced += 1;
    } catch (err) {
      const status = err?.response?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        continue;
      }
      remaining.push(item);
    }
  }

  writeOfflineQueue(remaining);
  return { synced, remaining: remaining.length, offline: false };
};

export const submitNotificationToBackend = async ({
  rawMessage,
  sourceApp,
  timestamp,
  deviceId = "android-device",
}) => {
  if (isMonitoringPaused()) {
    return { paused: true, submitted: false };
  }

  const cleanText = String(rawMessage || "").trim();
  if (!cleanText || containsSensitiveAuthText(cleanText)) {
    return { skipped: true, submitted: false };
  }

  const payload = {
    rawMessage: cleanText,
    sourceApp: sourceApp || "android_notification",
    deviceId,
    timestamp: timestamp || new Date().toISOString(),
  };

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    enqueueDraftPayload(payload);
    return { queuedOffline: true, submitted: false };
  }

  try {
    const res = await api.post("/transaction-drafts", payload);
    return { submitted: true, data: res.data };
  } catch (err) {
    if (!err?.response) {
      enqueueDraftPayload(payload);
      return { queuedOffline: true, submitted: false };
    }
    throw err;
  }
};
export const syncNativeAuthToken = async () => {
  if (!isCapacitorAndroid()) return;
  try {
    const token = window.localStorage.getItem("spendwise_token") || "";
    const apiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    if (typeof NativeNotificationBridge?.saveAuthToken === "function") {
      await NativeNotificationBridge.saveAuthToken({ token, apiBaseUrl });
    }
  } catch {
    // Ignore on non-native environments
  }
};