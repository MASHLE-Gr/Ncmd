const express = require("express");
const fs = require("fs");
const path = require("path");
const JSZip = require("jszip");

const app = express();
const EXTENSION_DIR = path.join(__dirname, "extension");

app.set("trust proxy", true);
app.use(express.json());

// Enable CORS for browser extensions and Roblox page scripts
app.use("/api", (req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

// Simulation state (resets when server restarts)
let balance = 1000;

const transactions = [];

function resolveBackendOrigin(req) {
  const custom = typeof req.query.backendUrl === "string" ? req.query.backendUrl.trim() : "";
  if (custom && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(custom)) {
    return custom;
  }
  const proto = req.get("x-forwarded-proto") || req.protocol || "http";
  const host = req.get("host") || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function buildExtensionTextFiles(origin) {
  const textNames = [
    "manifest.json",
    "background.js",
    "content.js",
    "popup.html",
    "popup.css",
    "popup.js"
  ];
  const serializedOrigin = JSON.stringify(origin);

  return textNames.map((filename) => {
    let content = fs.readFileSync(path.join(EXTENSION_DIR, filename), "utf8");
    if (filename === "background.js" || filename === "popup.js") {
      content = content.replace(
        /const DEFAULT_BACKEND_URL = "http:\/\/localhost:3000";/,
        `const DEFAULT_BACKEND_URL = ${serializedOrigin};`
      );
    }
    if (filename === "manifest.json") {
      const manifest = JSON.parse(content);
      const originPattern = `${origin}/*`;
      if (!manifest.host_permissions.includes(originPattern)) {
        manifest.host_permissions.push(originPattern);
      }
      content = JSON.stringify(manifest, null, 2) + "\n";
    }
    return { name: filename, content };
  });
}

app.get("/api/health", (req, res) => {
  res.json({ status: "online" });
});

app.get("/api/extension/files", (req, res) => {
  const origin = resolveBackendOrigin(req);
  const files = buildExtensionTextFiles(origin);
  res.json({ origin, files });
});

app.get("/api/extension/download", async (req, res) => {
  try {
    const origin = resolveBackendOrigin(req);
    const zip = new JSZip();
    const files = buildExtensionTextFiles(origin);

    for (const file of files) {
      zip.file(file.name, file.content);
    }

    const iconsDir = path.join(EXTENSION_DIR, "icons");
    if (fs.existsSync(iconsDir)) {
      for (const iconName of fs.readdirSync(iconsDir)) {
        const iconPath = path.join(iconsDir, iconName);
        if (fs.statSync(iconPath).isFile()) {
          zip.file(`icons/${iconName}`, fs.readFileSync(iconPath));
        }
      }
    }

    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    res.setHeader("Content-Type", "application/zip");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="roblox-balance-simulator-extension.zip"'
    );
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "Failed to package extension" });
  }
});

app.get("/api/config", (req, res) => {
  res.json({
    name: "My Backend",
    version: "1.1.0",
    maintenance: false,
    simulation: true
  });
});

// Get simulated balance
app.get("/api/sim/balance", (req, res) => {
  res.json({ balance });
});

// Get transaction history
app.get("/api/sim/transactions", (req, res) => {
  res.json({ transactions });
});

// Record a simulated transaction
app.post("/api/sim/transactions", (req, res) => {
  const { type, amount, description } = req.body;

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({
      error: "Invalid amount"
    });
  }

  if (!["purchase", "send", "credit", "debit"].includes(type)) {
    return res.status(400).json({
      error: "Invalid transaction type"
    });
  }

  const change =
    type === "send" || type === "debit"
      ? -amount
      : amount;

  if (balance + change < 0) {
    return res.status(400).json({
      error: "Insufficient simulated balance"
    });
  }

  balance += change;

  const transaction = {
    id: Date.now().toString(),
    type,
    amount,
    description: description || type,
    balanceAfter: balance,
    timestamp: new Date().toISOString()
  };

  transactions.unshift(transaction);

  res.json({
    success: true,
    balance,
    transaction
  });
});

// Reset simulation
app.post("/api/sim/reset", (req, res) => {
  balance = 1000;
  transactions.length = 0;

  res.json({
    success: true,
    balance,
    transactions: []
  });
});

app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`Backend running on port ${PORT}`);
});
