const STATE_KEY = "moni_kd_state_v1";
const AI_KEY_STORAGE = "moni_kd_ai_key_v1";
const ONBOARD_KEY = "moni_kd_onboarded_v1";

export function getSavedApiKey() {
  try { return localStorage.getItem(AI_KEY_STORAGE) || ""; } catch { return ""; }
}

export function saveApiKey(key) {
  try {
    if (key && key.trim()) localStorage.setItem(AI_KEY_STORAGE, key.trim());
    else localStorage.removeItem(AI_KEY_STORAGE);
  } catch {}
}

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function saveLocalState(state) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
}

export function clearLocalState() {
  try {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(ONBOARD_KEY);
  } catch {}
}

export function isOnboarded() {
  try { return localStorage.getItem(ONBOARD_KEY) === "1"; } catch { return false; }
}

export function setOnboarded() {
  try { localStorage.setItem(ONBOARD_KEY, "1"); } catch {}
}

function headers() {
  const h = { "Content-Type": "application/json" };
  const k = getSavedApiKey();
  if (k) h["X-AI-Key"] = k;
  return h;
}

export async function fetchHealth() {
  const res = await fetch("/api/health", { headers: headers() });
  return res.json();
}

export async function fetchSeed() {
  const res = await fetch("/api/seed", { headers: headers() });
  return res.json();
}

export async function apiCreateShop({ shopName, ownerName, industry, location, monthlyRent, phone }) {
  const res = await fetch("/api/create_shop", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ shopName, ownerName, industry, location, monthlyRent, phone }),
  });
  return res.json();
}

export async function fetchAnalytics(state, month = "2026-11") {
  const res = await fetch("/api/analytics", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ state, month }),
  });
  return res.json();
}

export async function apiParseVoice({ text, audioBase64, audioMime, state }) {
  const res = await fetch("/api/parse_voice", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ text, audioBase64, audioMime, state }),
  });
  return res.json();
}

export async function apiScanReceipt({ imageBase64, mimeType, sampleId }) {
  const res = await fetch("/api/scan_receipt", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ imageBase64, mimeType, sampleId }),
  });
  return res.json();
}

export async function apiChat({ mode, message, history, state }) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ mode, message, history, state }),
  });
  return res.json();
}

export async function apiCheckScam({ message, state }) {
  const res = await fetch("/api/check_scam", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ message, state }),
  });
  return res.json();
}

export async function apiExportExcel({ state, month, includeS1a, includeExpenses, includeSummary }) {
  const res = await fetch("/api/export_excel", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ state, month, includeS1a, includeExpenses, includeSummary }),
  });
  if (!res.ok) throw new Error("Export failed");
  const blob = await res.blob();
  const mNum = month.split("-")[1];
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `MoniKinhDoanh_QuanBunCoLan_T${mNum}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fmtVnd(n) {
  const v = Math.round(Number(n) || 0);
  return v.toLocaleString("vi-VN") + "đ";
}

export function fmtNum(n) {
  const v = Math.round(Number(n) || 0);
  return v.toLocaleString("vi-VN");
}

export function fmtMillionRange(low, high) {
  const l = (low / 1000000).toFixed(1).replace(".", ",").replace(",0", "");
  const h = (high / 1000000).toFixed(1).replace(".", ",").replace(",0", "");
  return `${l} – ${h} triệu`;
}

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
