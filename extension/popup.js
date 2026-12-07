const DEFAULT_BACKEND_URL = "http://localhost:3000";

const state = {
  transactions: [],
  balance: 0,
  backendUrl: DEFAULT_BACKEND_URL
};

const els = {
  connectionStatus: document.getElementById("connection-status"),
  balanceValue: document.getElementById("balance-value"),
  resetBtn: document.getElementById("reset-btn"),
  tabs: Array.from(document.querySelectorAll(".tab-btn")),
  panels: {
    transact: document.getElementById("panel-transact"),
    history: document.getElementById("panel-history"),
    settings: document.getElementById("panel-settings")
  },
  txForm: document.getElementById("tx-form"),
  txType: document.getElementById("tx-type"),
  txAmount: document.getElementById("tx-amount"),
  txDesc: document.getElementById("tx-desc"),
  submitTxBtn: document.getElementById("submit-tx-btn"),
  txFeedback: document.getElementById("tx-feedback"),
  presetBtns: Array.from(document.querySelectorAll(".preset-btn")),
  historyFilter: document.getElementById("history-filter"),
  historyCount: document.getElementById("history-count"),
  historyList: document.getElementById("history-list"),
  settingsForm: document.getElementById("settings-form"),
  backendUrlInput: document.getElementById("backend-url"),
  settingsFeedback: document.getElementById("settings-feedback")
};

function sendMessage(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, error: "No response from worker" });
    });
  });
}

function setStatus(isOnline) {
  els.connectionStatus.textContent = isOnline ? "Online" : "Offline";
  els.connectionStatus.className = `status-text ${isOnline ? "online" : "offline"}`;
}

function setFeedback(el, text, isOk) {
  el.textContent = text;
  el.className = `feedback ${text ? (isOk ? "ok" : "error") : ""}`;
}

function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(n);
}

function renderBalance() {
  els.balanceValue.textContent = `R$ ${formatNumber(state.balance)}`;
}

function renderHistory() {
  const filter = els.historyFilter.value;
  const filtered =
    filter === "all"
      ? state.transactions
      : state.transactions.filter((tx) => tx.type === filter);

  els.historyCount.textContent = `${filtered.length} ${
    filtered.length === 1 ? "entry" : "entries"
  }`;

  els.historyList.textContent = "";
  if (filtered.length === 0) {
    const empty = document.createElement("li");
    empty.className = "history-empty";
    empty.textContent = "No simulated transactions recorded yet.";
    els.historyList.appendChild(empty);
    return;
  }

  for (const tx of filtered) {
    const li = document.createElement("li");
    li.className = "history-item";

    const left = document.createElement("div");
    const desc = document.createElement("div");
    desc.className = "history-desc";
    desc.textContent = tx.description || tx.type;

    const meta = document.createElement("div");
    meta.className = "history-meta";
    const time = new Date(tx.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
    meta.textContent = `${tx.type} · ${time} · Bal ${formatNumber(tx.balanceAfter)}`;

    left.appendChild(desc);
    left.appendChild(meta);

    const isNegative = tx.type === "send" || tx.type === "debit";
    const right = document.createElement("div");
    right.className = `history-amount ${isNegative ? "neg" : "pos"}`;
    right.textContent = `${isNegative ? "-" : "+"}${formatNumber(tx.amount)}`;

    li.appendChild(left);
    li.appendChild(right);
    els.historyList.appendChild(li);
  }
}

async function refreshState() {
  const res = await sendMessage({ type: "GET_STATE" });
  if (!res.ok) {
    setStatus(false);
    setFeedback(els.txFeedback, res.error || "Unable to reach backend", false);
    return;
  }
  setStatus(true);
  state.balance = res.balance;
  state.transactions = res.transactions;
  state.backendUrl = res.backendUrl;
  els.backendUrlInput.value = res.backendUrl;
  renderBalance();
  renderHistory();
}

els.tabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    els.tabs.forEach((b) => {
      const active = b.dataset.tab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    Object.entries(els.panels).forEach(([key, panel]) => {
      panel.classList.toggle("active", key === target);
    });
  });
});

els.presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    els.txAmount.value = btn.dataset.amount;
  });
});

els.historyFilter.addEventListener("change", renderHistory);

els.txForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const type = els.txType.value;
  const amount = Number(els.txAmount.value);
  const description = els.txDesc.value.trim();

  els.submitTxBtn.disabled = true;
  setFeedback(els.txFeedback, "", true);

  const res = await sendMessage({
    type: "CREATE_TRANSACTION",
    payload: { type, amount, description }
  });

  els.submitTxBtn.disabled = false;
  if (!res.ok) {
    setFeedback(els.txFeedback, res.error || "Transaction failed", false);
    return;
  }

  state.balance = res.balance;
  state.transactions.unshift(res.transaction);
  renderBalance();
  renderHistory();
  els.txDesc.value = "";
  setFeedback(els.txFeedback, "Transaction recorded.", true);
});

els.resetBtn.addEventListener("click", async () => {
  els.resetBtn.disabled = true;
  const res = await sendMessage({ type: "RESET_SIM" });
  els.resetBtn.disabled = false;
  if (!res.ok) {
    setFeedback(els.txFeedback, res.error || "Reset failed", false);
    return;
  }
  state.balance = res.balance;
  state.transactions = [];
  renderBalance();
  renderHistory();
  setFeedback(els.txFeedback, "Simulation reset to R$ 1,000.", true);
});

els.settingsForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setFeedback(els.settingsFeedback, "Testing connection...", true);
  const res = await sendMessage({
    type: "SET_BACKEND_URL",
    url: els.backendUrlInput.value
  });
  if (!res.ok) {
    setStatus(false);
    setFeedback(els.settingsFeedback, res.error || "Connection failed", false);
    return;
  }
  setFeedback(els.settingsFeedback, "Connected and saved.", true);
  await refreshState();
});

refreshState();
