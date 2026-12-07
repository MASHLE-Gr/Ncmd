const DEFAULT_BACKEND_URL = "http://localhost:3000";

async function getBackendUrl() {
  const stored = await chrome.storage.local.get(["backendUrl"]);
  const raw = stored.backendUrl || DEFAULT_BACKEND_URL;
  return raw.replace(/\/+$/, "");
}

function formatBadge(balance) {
  if (!Number.isFinite(balance)) return "";
  if (balance >= 1000000) return `${(balance / 1000000).toFixed(1)}M`;
  if (balance >= 1000) return `${(balance / 1000).toFixed(1)}k`;
  return String(Math.floor(balance));
}

async function apiRequest(path, options = {}) {
  const baseUrl = await getBackendUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

async function syncBadge() {
  try {
    const data = await apiRequest("/api/sim/balance");
    await chrome.action.setBadgeText({ text: formatBadge(data.balance) });
    await chrome.action.setBadgeBackgroundColor({ color: "#2563EB" });
    return data.balance;
  } catch {
    await chrome.action.setBadgeText({ text: "OFF" });
    await chrome.action.setBadgeBackgroundColor({ color: "#DC2626" });
    return null;
  }
}

chrome.runtime.onInstalled.addListener(() => {
  syncBadge();
});

chrome.runtime.onStartup.addListener(() => {
  syncBadge();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === "GET_STATE") {
        const [health, balanceData, txData, backendUrl] = await Promise.all([
          apiRequest("/api/health"),
          apiRequest("/api/sim/balance"),
          apiRequest("/api/sim/transactions"),
          getBackendUrl()
        ]);
        await chrome.action.setBadgeText({ text: formatBadge(balanceData.balance) });
        await chrome.action.setBadgeBackgroundColor({ color: "#2563EB" });
        sendResponse({
          ok: true,
          backendUrl,
          health,
          balance: balanceData.balance,
          transactions: txData.transactions || []
        });
        return;
      }

      if (message.type === "CREATE_TRANSACTION") {
        const result = await apiRequest("/api/sim/transactions", {
          method: "POST",
          body: JSON.stringify(message.payload)
        });
        await chrome.action.setBadgeText({ text: formatBadge(result.balance) });
        await chrome.action.setBadgeBackgroundColor({ color: "#2563EB" });
        sendResponse({ ok: true, ...result });
        return;
      }

      if (message.type === "RESET_SIM") {
        const result = await apiRequest("/api/sim/reset", { method: "POST" });
        await chrome.action.setBadgeText({ text: formatBadge(result.balance) });
        await chrome.action.setBadgeBackgroundColor({ color: "#2563EB" });
        sendResponse({ ok: true, ...result });
        return;
      }

      if (message.type === "SET_BACKEND_URL") {
        const cleaned = String(message.url || "").trim().replace(/\/+$/, "");
        if (!cleaned || (!cleaned.startsWith("http://") && !cleaned.startsWith("https://"))) {
          throw new Error("Enter a valid http:// or https:// URL");
        }
        await chrome.storage.local.set({ backendUrl: cleaned });
        const health = await apiRequest("/api/health");
        await syncBadge();
        sendResponse({ ok: true, backendUrl: cleaned, health });
        return;
      }

      sendResponse({ ok: false, error: "Unknown message type" });
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : "Backend request failed"
      });
    }
  })();
  return true;
});
