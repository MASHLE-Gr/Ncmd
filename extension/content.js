(function () {
  if (document.getElementById("sim-extension-bar")) return;

  function detectItemDetails() {
    const titleEl =
      document.querySelector(".item-name-container h1") ||
      document.querySelector("h1");
    const priceEl =
      document.querySelector(".text-robux-lg") ||
      document.querySelector(".text-robux");

    const title = titleEl ? titleEl.textContent.trim() : "Roblox Item";
    const priceText = priceEl ? priceEl.textContent.replace(/[^0-9]/g, "") : "";
    const amount = priceText ? Number.parseInt(priceText, 10) : 100;

    return {
      title: title.slice(0, 80),
      amount: Number.isFinite(amount) && amount > 0 ? amount : 100
    };
  }

  const anchor =
    document.querySelector(".price-container") ||
    document.querySelector(".item-details-info-header") ||
    document.querySelector("#item-container");

  if (!anchor) return;

  const bar = document.createElement("div");
  bar.id = "sim-extension-bar";
  bar.style.display = "flex";
  bar.style.alignItems = "center";
  bar.style.gap = "10px";
  bar.style.marginTop = "10px";
  bar.style.padding = "8px 12px";
  bar.style.borderRadius = "8px";
  bar.style.border = "1px solid #cbd5e1";
  bar.style.background = "#f8fafc";
  bar.style.fontFamily = "system-ui, -apple-system, sans-serif";
  bar.style.fontSize = "13px";
  bar.style.color = "#0f172a";

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Simulate Purchase";
  button.style.padding = "6px 12px";
  button.style.borderRadius = "6px";
  button.style.border = "none";
  button.style.background = "#2563eb";
  button.style.color = "#ffffff";
  button.style.fontWeight = "600";
  button.style.fontSize = "12px";
  button.style.cursor = "pointer";

  const status = document.createElement("span");
  status.textContent = "Simulated ledger ready";
  status.style.color = "#475569";

  button.addEventListener("click", () => {
    const item = detectItemDetails();
    button.disabled = true;
    status.textContent = "Recording...";

    chrome.runtime.sendMessage(
      {
        type: "CREATE_TRANSACTION",
        payload: {
          type: "purchase",
          amount: item.amount,
          description: `Catalog: ${item.title}`
        }
      },
      (res) => {
        button.disabled = false;
        if (chrome.runtime.lastError || !res || !res.ok) {
          status.textContent =
            (res && res.error) || "Could not reach simulator backend";
          status.style.color = "#dc2626";
          return;
        }
        status.textContent = `Recorded +${item.amount} · Balance: ${res.balance}`;
        status.style.color = "#16a34a";
      }
    );
  });

  bar.appendChild(button);
  bar.appendChild(status);
  anchor.appendChild(bar);
})();
