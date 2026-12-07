const state = {
  balance: 1000,
  transactions: [],
  ledgerFilter: "all",
  ledgerSearch: "",
  files: [],
  activeFileName: "manifest.json"
};

const els = {
  backendStatusText: document.getElementById("backend-status-text"),
  backendVersion: document.getElementById("backend-version"),
  backendOriginLabel: document.getElementById("backend-origin-label"),
  headerDownloadBtn: document.getElementById("header-download-btn"),
  webResetBtn: document.getElementById("web-reset-btn"),
  simStatus: document.getElementById("sim-status"),
  simBalance: document.getElementById("sim-balance"),
  simResetBtn: document.getElementById("sim-reset-btn"),
  simBackendPreview: document.getElementById("sim-backend-preview"),
  popupTabs: Array.from(document.querySelectorAll("[data-popup-tab]")),
  popupPanels: {
    transact: document.getElementById("popup-panel-transact"),
    history: document.getElementById("popup-panel-history"),
    settings: document.getElementById("popup-panel-settings")
  },
  simTxForm: document.getElementById("sim-tx-form"),
  simTxType: document.getElementById("sim-tx-type"),
  simTxAmount: document.getElementById("sim-tx-amount"),
  simTxDesc: document.getElementById("sim-tx-desc"),
  simSubmitBtn: document.getElementById("sim-submit-btn"),
  simFeedback: document.getElementById("sim-feedback"),
  presetBtns: Array.from(document.querySelectorAll(".preset-btn")),
  simHistoryFilter: document.getElementById("sim-history-filter"),
  simHistoryCount: document.getElementById("sim-history-count"),
  simHistoryList: document.getElementById("sim-history-list"),
  downloadConfigForm: document.getElementById("download-config-form"),
  packageBackendUrl: document.getElementById("package-backend-url"),
  downloadFeedback: document.getElementById("download-feedback"),
  ledgerFilterBtns: Array.from(document.querySelectorAll("[data-ledger-filter]")),
  ledgerSearch: document.getElementById("ledger-search"),
  ledgerTbody: document.getElementById("ledger-tbody"),
  ledgerEmpty: document.getElementById("ledger-empty"),
  sampleTxBtn: document.getElementById("sample-tx-btn"),
  fileTabs: document.getElementById("file-tabs"),
  fileCode: document.getElementById("file-code"),
  copyFileBtn: document.getElementById("copy-file-btn")
};

function formatNumber(n) {
  return new Intl.NumberFormat("en-US").format(n);
}

function setFeedback(el, text, ok) {
  el.textContent = text;
  el.className = `ext-feedback ${text ? (ok ? "ok" : "error") : ""}`;
}

async function apiJson(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function renderBalance() {
  els.simBalance.textContent = `R$ ${formatNumber(state.balance)}`;
}

function renderPopupHistory() {
  const filter = els.simHistoryFilter.value;
  const list =
    filter === "all"
      ? state.transactions
      : state.transactions.filter((tx) => tx.type === filter);

  els.simHistoryCount.textContent = `${list.length} ${list.length === 1 ? "entry" : "entries"}`;
  els.simHistoryList.textContent = "";

  if (list.length === 0) {
    const empty = document.createElement("li");
    empty.className = "ext-history-empty";
    empty.textContent = "No simulated transactions recorded yet.";
    els.simHistoryList.appendChild(empty);
    return;
  }

  for (const tx of list) {
    const li = document.createElement("li");
    li.className = "ext-history-item";

    const left = document.createElement("div");
    const desc = document.createElement("div");
    desc.className = "ext-history-desc";
    desc.textContent = tx.description || tx.type;

    const meta = document.createElement("div");
    meta.className = "ext-history-meta";
    const time = new Date(tx.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
    meta.textContent = `${tx.type} · ${time} · Bal ${formatNumber(tx.balanceAfter)}`;

    left.appendChild(desc);
    left.appendChild(meta);

    const isNeg = tx.type === "send" || tx.type === "debit";
    const amt = document.createElement("div");
    amt.className = `ext-history-amt ${isNeg ? "neg" : "pos"}`;
    amt.textContent = `${isNeg ? "-" : "+"}${formatNumber(tx.amount)}`;

    li.appendChild(left);
    li.appendChild(amt);
    els.simHistoryList.appendChild(li);
  }
}

function renderLedger() {
  const q = state.ledgerSearch.trim().toLowerCase();
  const rows = state.transactions.filter((tx) => {
    const matchType = state.ledgerFilter === "all" || tx.type === state.ledgerFilter;
    const matchText =
      !q ||
      (tx.description || "").toLowerCase().includes(q) ||
      tx.type.toLowerCase().includes(q);
    return matchType && matchText;
  });

  els.ledgerTbody.textContent = "";
  if (rows.length === 0) {
    els.ledgerEmpty.hidden = false;
    return;
  }
  els.ledgerEmpty.hidden = true;

  for (const tx of rows) {
    const tr = document.createElement("tr");
    const isNeg = tx.type === "send" || tx.type === "debit";

    const tdTime = document.createElement("td");
    tdTime.className = "mono";
    tdTime.textContent = new Date(tx.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });

    const tdType = document.createElement("td");
    tdType.className = "type-label";
    tdType.textContent = tx.type;

    const tdDesc = document.createElement("td");
    tdDesc.textContent = tx.description || tx.type;

    const tdAmt = document.createElement("td");
    tdAmt.className = `num ${isNeg ? "amt-neg" : "amt-pos"}`;
    tdAmt.textContent = `${isNeg ? "-" : "+"}${formatNumber(tx.amount)}`;

    const tdBal = document.createElement("td");
    tdBal.className = "num";
    tdBal.textContent = `R$ ${formatNumber(tx.balanceAfter)}`;

    tr.appendChild(tdTime);
    tr.appendChild(tdType);
    tr.appendChild(tdDesc);
    tr.appendChild(tdAmt);
    tr.appendChild(tdBal);
    els.ledgerTbody.appendChild(tr);
  }
}

function renderFiles() {
  els.fileTabs.textContent = "";
  for (const file of state.files) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `file-tab ${file.name === state.activeFileName ? "active" : ""}`;
    btn.textContent = file.name;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(file.name === state.activeFileName));
    btn.addEventListener("click", () => {
      state.activeFileName = file.name;
      renderFiles();
    });
    els.fileTabs.appendChild(btn);
  }

  const active = state.files.find((f) => f.name === state.activeFileName);
  els.fileCode.textContent = active ? active.content : "";
}

async function loadState() {
  const origin = window.location.origin;
  els.backendOriginLabel.textContent = origin;
  els.packageBackendUrl.value = origin;
  els.simBackendPreview.value = origin;
  els.headerDownloadBtn.href = `/api/extension/download?backendUrl=${encodeURIComponent(origin)}`;

  try {
    const [health, config, bal, txData, extFiles] = await Promise.all([
      apiJson("/api/health"),
      apiJson("/api/config"),
      apiJson("/api/sim/balance"),
      apiJson("/api/sim/transactions"),
      apiJson(`/api/extension/files?backendUrl=${encodeURIComponent(origin)}`)
    ]);

    els.backendStatusText.textContent = health.status === "online" ? "Backend Online" : "Offline";
    els.backendStatusText.className = health.status === "online" ? "ok" : "error";
    els.backendVersion.textContent = `${config.name} v${config.version} · Manifest V3`;

    els.simStatus.textContent = "Online";
    els.simStatus.className = "ext-status online";

    state.balance = bal.balance;
    state.transactions = txData.transactions || [];
    state.files = extFiles.files || [];

    renderBalance();
    renderPopupHistory();
    renderLedger();
    renderFiles();
  } catch (err) {
    els.backendStatusText.textContent = "Backend Offline";
    els.backendStatusText.className = "error";
    els.simStatus.textContent = "Offline";
    els.simStatus.className = "ext-status offline";
    setFeedback(els.simFeedback, err instanceof Error ? err.message : "Failed to load", false);
  }
}

async function recordTransaction(type, amount, description) {
  const res = await apiJson("/api/sim/transactions", {
    method: "POST",
    body: JSON.stringify({ type, amount, description })
  });
  state.balance = res.balance;
  state.transactions.unshift(res.transaction);
  renderBalance();
  renderPopupHistory();
  renderLedger();
  return res;
}

async function resetSimulation() {
  const res = await apiJson("/api/sim/reset", { method: "POST" });
  state.balance = res.balance;
  state.transactions = [];
  renderBalance();
  renderPopupHistory();
  renderLedger();
  setFeedback(els.simFeedback, "Simulation reset to R$ 1,000.", true);
}

els.popupTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.popupTab;
    els.popupTabs.forEach((b) => {
      const active = b.dataset.popupTab === target;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    Object.entries(els.popupPanels).forEach(([key, panel]) => {
      panel.classList.toggle("active", key === target);
    });
  });
});

els.presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    els.simTxAmount.value = btn.dataset.amount;
  });
});

els.simHistoryFilter.addEventListener("change", renderPopupHistory);

els.simTxForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const type = els.simTxType.value;
  const amount = Number(els.simTxAmount.value);
  const description = els.simTxDesc.value.trim();

  els.simSubmitBtn.disabled = true;
  setFeedback(els.simFeedback, "", true);
  try {
    await recordTransaction(type, amount, description);
    els.simTxDesc.value = "";
    setFeedback(els.simFeedback, "Transaction recorded.", true);
  } catch (err) {
    setFeedback(els.simFeedback, err instanceof Error ? err.message : "Error", false);
  } finally {
    els.simSubmitBtn.disabled = false;
  }
});

els.simResetBtn.addEventListener("click", resetSimulation);
els.webResetBtn.addEventListener("click", resetSimulation);

els.sampleTxBtn.addEventListener("click", async () => {
  try {
    await recordTransaction("purchase", 250, "Catalog: Valkyrie Helm (Sample)");
  } catch (err) {
    setFeedback(els.simFeedback, err instanceof Error ? err.message : "Error", false);
  }
});

els.ledgerFilterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.ledgerFilter = btn.dataset.ledgerFilter;
    els.ledgerFilterBtns.forEach((b) => {
      b.classList.toggle("active", b.dataset.ledgerFilter === state.ledgerFilter);
    });
    renderLedger();
  });
});

els.ledgerSearch.addEventListener("input", (e) => {
  state.ledgerSearch = e.target.value;
  renderLedger();
});

els.downloadConfigForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const url = els.packageBackendUrl.value.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(url)) {
    setFeedback(els.downloadFeedback, "Enter a valid http:// or https:// host URL without trailing path.", false);
    return;
  }
  setFeedback(els.downloadFeedback, "Packaging extension ZIP...", true);
  window.location.assign(`/api/extension/download?backendUrl=${encodeURIComponent(url)}`);
});

els.copyFileBtn.addEventListener("click", async () => {
  const active = state.files.find((f) => f.name === state.activeFileName);
  if (!active) return;
  try {
    await navigator.clipboard.writeText(active.content);
    els.copyFileBtn.textContent = "Copied";
    setTimeout(() => {
      els.copyFileBtn.textContent = "Copy File";
    }, 1500);
  } catch {
    els.copyFileBtn.textContent = "Copy failed";
  }
});

loadState();
