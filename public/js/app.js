import {
  appLogoSvg,
  buildSampleReceiptPng,
  momoIcon,
  momoPill,
  moniSvg,
  qrSvg,
  shopAvatarSvg,
} from "./icons.js";
import {
  apiChat,
  apiCheckScam,
  apiCreateShop,
  apiExportExcel,
  apiParseVoice,
  apiScanReceipt,
  clearLocalState,
  esc,
  fetchAnalytics,
  fetchHealth,
  fetchSeed,
  fmtMillionRange,
  fmtNum,
  fmtVnd,
  getSavedApiKey,
  isOnboarded,
  loadLocalState,
  saveApiKey,
  saveLocalState,
  setOnboarded,
} from "./api.js";

const INDUSTRY_PRESETS = {
  food: {
    label: "Ăn uống",
    sub: "Bún, phở, cơm",
    icon: "noodle",
    sampleShop: "Quán cơm chị Mai",
    sampleOwner: "Chị Mai",
    voiceSamples: [
      "5 ký thịt cô Hạnh 680, bún 150, đổi gas 450",
      "Rau thơm 60, giá đỗ 45, hành chanh 40",
      "Chị Hoa nợ 320 tiền cơm tuần này",
      "Trả chú Tư 320 tiền xương, mua đá 30",
    ],
  },
  cafe: {
    label: "Cà phê / Trà sữa",
    sub: "Đồ uống, giải khát",
    icon: "ask_moni",
    sampleShop: "Tiệm cà phê Minh",
    sampleOwner: "Anh Minh",
    voiceSamples: [
      "Nhập 3 ký cà phê hạt 570, 2 thùng sữa tươi 640, ly nhựa 220",
      "Trà lài 180, đường cát 95, đá bi 40",
      "Nợ mối sữa Minh Anh 1 triệu 2 cuối tuần trả",
      "Tiền điện tháng này 1 triệu 200",
    ],
  },
  grocery: {
    label: "Tạp hóa / Bán lẻ",
    sub: "Hàng tiêu dùng",
    icon: "debt_book",
    sampleShop: "Tạp hóa chú Bảy",
    sampleOwner: "Chú Bảy",
    voiceSamples: [
      "Nhập 5 thùng nước ngọt 950, mì gói 480, tiền điện 850",
      "Bánh kẹo 620, dầu ăn 380, bọc nilon 50",
      "Chú Tư đầu ngõ mua chịu 280 cuối tháng trả",
      "Nợ đại lý bia 3 triệu 5 thứ Bảy trả",
    ],
  },
  market: {
    label: "Sạp chợ / Trái cây",
    sub: "Hàng tươi mỗi sáng",
    icon: "veg",
    sampleShop: "Sạp trái cây cô Ba",
    sampleOwner: "Cô Ba",
    voiceSamples: [
      "Lấy 30 ký cam 600, 15 ký xoài 450, tiền xe chở 80",
      "Túi bóng 50, đá ướp 30, tiền sạp 150",
      "Chị Mai lấy sỉ nợ 1 triệu 5 thứ Bảy trả",
      "Nhập 20 ký thanh long 340",
    ],
  },
};

// ============================================================================
// GLOBAL APP STATE
// ============================================================================
const ui = {
  screen: isOnboarded() ? "home" : "login",
  prevScreen: "home",
  state: null,
  analytics: null,
  aiStatus: { mode: "loading", provider: "Đang kiểm tra…", connected: false },
  homeTab: "month", // "today" | "month"
  selectedMonth: "2026-11",
  selectedBarDay: null,
  debtTab: "receivable", // "receivable" | "payable"
  activeDebtId: null,
  remindTone: "gentle", // "gentle" | "friendly" | "second"
  showInsightModal: false,
  showTodayExpensesModal: false,

  // Voice / Parse state
  voiceText: "",
  recording: false,
  parsingVoice: false,
  mediaRecorder: null,
  audioChunks: [],
  speechRec: null,
  pendingExpenses: [],
  pendingDebts: [],
  pendingPriceAlerts: [],
  pendingNote: "",
  pendingTranscript: "",

  // Receipt Scan state
  scanImage: null,
  scanning: false,
  scanResult: null,

  // Close Book chat state
  closeMessages: [],
  closeChips: ["Hết rồi", "Thêm tiền đá 30k", "Thêm hành 25k"],
  closeStep: 1,
  closeDone: false,
  closeResult: null,
  closeBusy: false,
  jarDepositedToday: false,

  // Ask Moni chat state
  askMessages: [
    {
      role: "assistant",
      text: "Chào cô Lan! Cô muốn hỏi về lời lỗ tháng 11, giá thịt mối cô Hạnh, hay quy định thuế 2026 (ngưỡng 1 tỷ, sổ S1a) cứ hỏi Moni nhé!",
    },
  ],
  askBusy: false,

  // Export state
  exportMonth: "2026-11",
  exportS1a: true,
  exportExpenses: true,
  exportSummary: true,
  exportBusy: false,

  // New Shop Creation Form (for first-time merchants!)
  newShopIndustry: "cafe",
  newShopName: "",
  newShopOwner: "",
  newShopLocation: "",
  newShopRent: 5000000,
  creatingShop: false,

  // Scam checker state
  scamInput:
    "CUC THUE thong bao: Ho kinh doanh cua ba chua cap nhat ma so thue 2026. Vui long bam thue-gov-vn.top va cung cap CCCD, ma OTP trong 24h de tranh bi phat.",
  scamResult: null,
  scamBusy: false,
};

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

// ============================================================================
// DATA SYNC & HELPERS
// ============================================================================
async function refreshAnalytics(month = ui.selectedMonth) {
  if (!ui.state) return;
  saveLocalState(ui.state);
  try {
    const res = await fetchAnalytics(ui.state, month);
    if (res.analytics) ui.analytics = res.analytics;
  } catch (e) {
    console.error("Analytics error", e);
  }
}

async function refreshHealth() {
  try {
    const res = await fetchHealth();
    if (res.ai) ui.aiStatus = res.ai;
  } catch {
    ui.aiStatus = { mode: "offline", provider: "Chế độ cục bộ", connected: false };
  }
  updateJudgePanelStatus();
}

function updateJudgePanelStatus() {
  const el = document.getElementById("jp-ai-status");
  if (!el) return;
  el.className = "jp-status-card" + (ui.aiStatus.connected ? " live" : "");
  el.innerHTML = `<span class="jp-dot"></span><div class="jp-status-text">${
    ui.aiStatus.connected
      ? `<b>AI Live đang hoạt động:</b> ${esc(ui.aiStatus.provider)}`
      : `<b>Chế độ thử nhanh:</b> ${esc(ui.aiStatus.provider)} (bấm Cấu hình API Key để bật AI Live)`
  }</div>`;
}

function goto(screen) {
  if (ui.screen !== screen) ui.prevScreen = ui.screen;
  ui.screen = screen;
  if (screen === "close_book" && ui.closeMessages.length === 0) {
    initCloseBookChat();
  }
  if (screen === "scam" && !ui.scamResult && ui.scamInput.trim()) {
    runScamCheck();
  }
  render();
}

function initCloseBookChat() {
  const shop = ui.state.shop;
  const today = shop.today;
  const todayItems = ui.state.expenses.filter(
    (e) => e.date === today && (e.spreadDays || 1) <= 1
  );
  const totalToday = todayItems.reduce((s, x) => s + Number(x.amount || 0), 0);
  if (todayItems.length > 0) {
    ui.closeMessages = [
      {
        role: "assistant",
        type: "summary_intro",
        text: `Chào ${shop.owner}! Hôm nay ${shop.name} đã ghi ${todayItems.length} khoản chi:`,
        items: todayItems,
        total: totalToday,
      },
      {
        role: "assistant",
        text: `Còn khoản chi lẻ nào chưa ghi không ${shop.owner}, như tiền đá hay bao bì?`,
      },
    ];
  } else {
    ui.closeMessages = [
      {
        role: "assistant",
        text: `Chào ${shop.owner}! Hôm nay ${shop.name} chưa ghi khoản chi nào. Có khoản nhập hàng hay chi lẻ nào cần thêm trước khi chốt không ạ?`,
      },
    ];
  }
  ui.closeChips = ["Hết rồi", "Thêm tiền đá 30k", "Thêm chi phí lẻ 50k"];
  ui.closeStep = 1;
  ui.closeDone = false;
  ui.closeResult = null;
}

function statusBarHtml(time = "9:41", light = false) {
  const c = light ? "#fff" : "#1F1222";
  return `<div class="status-bar" style="color:${c}">
    <span>${time}</span>
    <div style="display:flex;gap:4px;align-items:center">
      <span class="material-symbols-rounded" style="font-size:16px">signal_cellular_alt</span>
      <span style="font-size:11.5px;font-weight:700">5G</span>
      <span class="material-symbols-rounded" style="font-size:16px">battery_full</span>
    </div>
  </div>`;
}

function bottomNavHtml(active = "home") {
  const isLarge = ui.state?.settings?.largeFont;
  if (isLarge) {
    return `<nav class="bnav large-nav">
      <button class="bnav-item ${active === "home" ? "active" : ""}" data-nav="home">
        ${momoPill("sm")}
        <span style="font-size:13.5px;margin-top:2px">Moni</span>
      </button>
      <div style="display:flex;flex-direction:column;align-items:center">
        <button class="mic-fab" style="width:64px;height:64px;margin-top:-32px" data-nav="voice" aria-label="Nói chợ">
          <span class="material-symbols-rounded" style="font-size:32px;font-variation-settings:'FILL' 1">mic</span>
        </button>
      </div>
      <button class="bnav-item ${active === "debt" ? "active" : ""}" data-nav="debt">
        <span class="material-symbols-rounded" style="font-size:28px">menu_book</span>
        <span style="font-size:13.5px">Sổ nợ</span>
      </button>
    </nav>`;
  }

  return `<nav class="bnav">
    <button class="bnav-item ${active === "home" ? "active" : ""}" data-nav="home">
      ${active === "home" ? momoPill("sm") : `<span style="display:inline-flex;align-items:center;justify-content:center;background:#E5E7EB;color:#6B7280;border-radius:10px;padding:3px 9px;font-size:11px;font-weight:800">momo</span>`}
      <span style="margin-top:2px">Moni</span>
    </button>
    <button class="bnav-item ${active === "ledger" ? "active" : ""}" data-nav="ledger">
      <span class="material-symbols-rounded">bar_chart</span>
      <span>Lời lỗ</span>
    </button>
    <div style="display:flex;flex-direction:column;align-items:center">
      <button class="mic-fab" data-nav="voice" aria-label="Nói tiền chợ">
        <span class="material-symbols-rounded" style="font-size:28px;font-variation-settings:'FILL' 1">mic</span>
      </button>
      <span style="font-size:11px;font-weight:700;color:var(--pink);margin-top:2px">Nói chợ</span>
    </div>
    <button class="bnav-item ${active === "debt" ? "active" : ""}" data-nav="debt">
      <span class="material-symbols-rounded">menu_book</span>
      <span>Sổ nợ</span>
    </button>
    <button class="bnav-item ${active === "tools" ? "active" : ""}" data-nav="tools">
      <span class="material-symbols-rounded">grid_view</span>
      <span>Công cụ</span>
    </button>
  </nav>`;
}

// ============================================================================
// SCREEN RENDERERS
// ============================================================================

function renderLogin() {
  return `<div class="screen bg-blush">
    ${statusBarHtml("9:41")}
    <div class="scroll-body" style="padding:16px 18px 24px;gap:14px">
      <div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;margin-top:8px">
        ${appLogoSvg(64)}
        <div>
          <div style="display:flex;align-items:center;justify-content:center;gap:8px">
            <span style="font-size:25px;font-weight:800;letter-spacing:-.02em">Moni Kinh Doanh</span>
            ${momoPill("sm")}
          </div>
          <div style="font-size:14px;color:var(--muted);margin-top:3px">Đồng hành cùng tiểu thương mọi ngành hàng</div>
        </div>
      </div>

      <!-- Path 1: Brand-New Merchant (Real Product Onboarding!) -->
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:11px;border:2px solid var(--pink);box-shadow:0 10px 24px -10px rgba(235,34,139,.22)">
        <div style="display:flex;align-items:center;gap:11px">
          ${momoIcon("ask_moni", 44)}
          <div style="flex:1">
            <span style="font-size:11px;font-weight:800;color:var(--pink);letter-spacing:.04em">KHÁCH HÀNG MỚI · 30 GIÂY</span>
            <b style="font-size:16.5px;display:block">Tạo quán mới của riêng bạn</b>
          </div>
        </div>
        <div style="font-size:13.5px;color:#4B5563;line-height:1.45">Bắt đầu từ ngày đầu tiên với tên quán, ngành hàng (Cà phê, Ăn uống, Tạp hóa, Sạp chợ…) và tiền mặt bằng thật của bạn.</div>
        <button class="btn-primary" id="btn-go-create-shop" style="height:48px;font-size:15.5px">✨ Bắt đầu quán mới ngay</button>
      </div>

      <!-- Path 2: Fast Judge Demo Profile (90-day prefilled) -->
      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:11px">
        <div style="display:flex;align-items:center;gap:12px">
          ${shopAvatarSvg(48)}
          <div style="flex:1;min-width:0">
            <span style="font-size:11px;font-weight:800;color:var(--green);letter-spacing:.04em">DỮ LIỆU MẪU · 90 NGÀY</span>
            <b style="font-size:16px;display:block">Quán bún cô Lan</b>
            <span style="font-size:12.5px;color:var(--muted)">Xem ngay dự báo, cảnh báo tăng giá &amp; hàng dư</span>
          </div>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn-soft" id="btn-login-start" style="flex:1.4">Dùng thử Quán cô Lan</button>
          <button class="btn-secondary" id="btn-login-tour" style="flex:1;height:42px;font-size:13.5px;border-radius:13px">Giới thiệu</button>
        </div>
      </div>

      <div style="font-size:12.5px;color:var(--muted);text-align:center;margin-top:auto">Có thể chuyển đổi giữa quán mới &amp; quán mẫu bất cứ lúc nào trong <b>Công cụ → Cài đặt</b>.</div>
    </div>
  </div>`;
}

function renderCreateShop() {
  const ind = ui.newShopIndustry || "cafe";
  const preset = INDUSTRY_PRESETS[ind] || INDUSTRY_PRESETS.cafe;
  const rentPresets = [
    [0, "Nhà riêng (0đ)"],
    [5000000, "5 triệu"],
    [8000000, "8 triệu"],
    [12000000, "12 triệu"],
  ];

  return `<div class="screen bg-sage">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="login"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Tạo quán mới (30 giây)</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:12px">
      <div style="display:flex;align-items:center;gap:10px">
        ${moniSvg(44, "happy")}
        <div class="card" style="padding:10px 13px;border-radius:4px 16px 16px 16px;font-size:13.5px;line-height:1.4">Chỉ cần 3 thông tin để <b>Moni Kinh Doanh</b> tự điều chỉnh từ ngữ &amp; cách tính lời đúng ngành của bạn!</div>
      </div>

      <!-- 1. Industry Selector -->
      <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:9px">
        <b style="font-size:14.5px">1. Bạn đang kinh doanh ngành gì?</b>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          ${Object.entries(INDUSTRY_PRESETS)
            .map(
              ([key, p]) => `<button class="ind-pick-btn" data-ind="${key}" style="display:flex;align-items:center;gap:9px;padding:10px;border-radius:14px;text-align:left;${ind === key ? "background:#FFF0F7;border:2px solid var(--pink);" : "background:#FAFAFC;border:1.5px solid var(--border);"}">
              ${momoIcon(p.icon, 32)}
              <div style="min-width:0"><b style="font-size:13.5px;display:block">${p.label}</b><span style="font-size:11.5px;color:var(--muted)">${p.sub}</span></div>
            </button>`
            )
            .join("")}
        </div>
      </div>

      <!-- 2. Shop & Owner Name -->
      <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px">
        <b style="font-size:14.5px">2. Tên quán &amp; cách Moni gọi bạn</b>
        <input id="new-shop-name" class="field-input" value="${esc(ui.newShopName)}" placeholder="Tên quán (VD: ${esc(preset.sampleShop)})" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <input id="new-shop-owner" class="field-input" value="${esc(ui.newShopOwner)}" placeholder="Tên gọi (VD: ${esc(preset.sampleOwner)})" />
          <input id="new-shop-loc" class="field-input" value="${esc(ui.newShopLocation)}" placeholder="Quận / Chợ" />
        </div>
      </div>

      <!-- 3. Fixed Monthly Rent (Auto-Spread!) -->
      <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:9px">
        <div>
          <b style="font-size:14.5px">3. Tiền mặt bằng mỗi tháng (tùy chọn)</b>
          <div style="font-size:12.5px;color:var(--muted);margin-top:2px">Moni tự <b>chia đều 30 ngày</b> (${fmtVnd(Math.round((Number(ui.newShopRent) || 0) / 30))}/ngày) để lời hôm nay luôn chính xác.</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${rentPresets
            .map(
              ([val, lbl]) => `<button class="rent-chip" data-rent="${val}" style="padding:7px 11px;border-radius:12px;font-size:12.5px;font-weight:700;${Number(ui.newShopRent) === val ? "background:var(--pink);color:#fff" : "background:#FAFAFC;border:1.5px solid var(--border);color:var(--ink)"}">${lbl}</button>`
            )
            .join("")}
        </div>
      </div>
    </div>

    <div style="flex:none;padding:10px 16px 24px;background:#fff;border-top:1px solid var(--border)">
      <button class="btn-primary" id="btn-submit-new-shop" ${ui.creatingShop ? "disabled" : ""}>
        ${ui.creatingShop ? `<span class="spinner"></span>Đang thiết lập quán…` : "Tạo quán &amp; bắt đầu dùng ngay"}
      </button>
    </div>
  </div>`;
}

function renderWelcome() {
  return `<div class="screen bg-sage">
    ${statusBarHtml("9:41")}
    <div class="scroll-body" style="padding:14px 18px 26px;gap:14px">
      <div style="display:flex;gap:6px"><div style="width:32px;height:6px;border-radius:3px;background:var(--pink)"></div><div style="width:8px;height:6px;border-radius:3px;background:#F5C6DE"></div></div>
      <div style="display:flex;align-items:center;gap:12px">
        ${moniSvg(68, "happy")}
        <div class="card" style="padding:10px 13px;border-radius:16px 16px 16px 4px;font-size:14px;line-height:1.45;border:1px solid #FBCFE8">Chào cô Lan! Con là <b>Moni Kinh Doanh</b> trên MoMo.</div>
      </div>
      <div>
        <div style="font-size:26px;font-weight:800;line-height:1.18">Trọn vòng tiền quán<br><span style="color:var(--pink)">chỉ trên 1 màn hình</span></div>
        <div style="font-size:14.5px;color:#4B5563;line-height:1.5;margin-top:6px">Cô chỉ cần nói hoặc chụp tiền chợ. Tối 9 giờ Moni hỏi 3 câu, báo lời thật ngay.</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div class="card" style="padding:13px;display:flex;flex-direction:column;gap:7px;border:1.5px solid #FBCFE8">
          <div style="display:flex;justify-content:space-between;align-items:center">${momoIcon("camera_bill", 34)}<span style="font:700 10.5px monospace;color:var(--pink)">BƯỚC 1</span></div>
          <b style="font-size:15px">Chi ra 3 giây</b>
          <span style="font-size:12px;color:var(--muted)">Chụp bill hoặc nói</span>
        </div>
        <div class="card" style="padding:13px;display:flex;flex-direction:column;gap:7px;border:1.5px solid #A7F3D0">
          <div style="display:flex;justify-content:space-between;align-items:center">${momoIcon("s1a_ledger", 34)}<span style="font:700 10.5px monospace;color:var(--green)">BƯỚC 2</span></div>
          <b style="font-size:15px">Biết lời mỗi tối</b>
          <span style="font-size:12px;color:var(--muted)">Chốt sổ 30 giây</span>
        </div>
        <div class="card" style="padding:13px;display:flex;flex-direction:column;gap:7px">
          <div style="display:flex;justify-content:space-between;align-items:center">${momoIcon("tui_than_tai", 34)}<span style="font-size:10.5px;font-weight:700;color:var(--pink);background:#FCE7F3;padding:2px 6px;border-radius:7px">Lộ trình</span></div>
          <b style="font-size:15px">Giữ tiền sinh lời</b>
          <span style="font-size:12px;color:var(--muted)">Hũ Túi Thần Tài</span>
        </div>
        <div class="card" style="padding:13px;display:flex;flex-direction:column;gap:7px">
          <div style="display:flex;justify-content:space-between;align-items:center">${momoIcon("vay_nhanh", 34)}<span style="font-size:10.5px;font-weight:700;color:var(--pink);background:#FCE7F3;padding:2px 6px;border-radius:7px">Lộ trình</span></div>
          <b style="font-size:15px">Xoay vốn mối sỉ</b>
          <span style="font-size:12px;color:var(--muted)">Vay Nhanh 1 chạm</span>
        </div>
      </div>
      <div style="flex:1"></div>
      <button class="btn-primary" data-nav="privacy">Tiếp tục</button>
    </div>
  </div>`;
}

function renderPrivacy() {
  const s = ui.state.settings;
  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="scroll-body" style="padding:14px 18px 26px;gap:14px">
      <div style="display:flex;gap:6px"><div style="width:8px;height:6px;border-radius:3px;background:#F5C6DE"></div><div style="width:32px;height:6px;border-radius:3px;background:var(--pink)"></div></div>
      <div>
        <div style="font-size:25px;font-weight:800">Moni đứng về phía cô</div>
        <div style="font-size:14.5px;color:var(--muted);margin-top:4px;line-height:1.45">Dữ liệu là của riêng cô. Cô toàn quyền quyết định ghi gì và xuất cho ai xem.</div>
      </div>
      <div class="card" style="padding:4px 15px">
        <div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #F3F4F6;align-items:center">${momoIcon("camera_bill", 38)}<div><b style="font-size:15px">Chỉ cần ghi tiền chợ</b><div style="font-size:13.5px;color:var(--muted)">Không phải ghi từng tô bún bán ra.</div></div></div>
        <div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #F3F4F6;align-items:center">${momoIcon("lock", 38)}<div><b style="font-size:15px">Doanh thu: cô tự quyết</b><div style="font-size:13.5px;color:var(--muted)">Nói 1 con số tổng, hoặc bỏ qua cũng được.</div></div></div>
        <div style="display:flex;gap:12px;padding:12px 0;align-items:center">${momoIcon("scam_shield", 38)}<div><b style="font-size:15px">Không tự nộp cho ai</b><div style="font-size:13.5px;color:var(--muted)">Sổ S1a chỉ tải về máy cô khi cô bấm.</div></div></div>
      </div>
      <div class="card" style="padding:4px 15px">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid #F3F4F6">
          <div><b style="font-size:14.5px">Đồng bộ tổng QR làm doanh thu</b><div style="font-size:13px;color:var(--muted)">Mặc định tắt: cô tự nói số mỗi tối</div></div>
          <button class="toggle ${s.syncQrRevenue ? "on" : ""}" data-toggle="syncQrRevenue"></button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0">
          <div><b style="font-size:14.5px">Chế độ Chữ lớn (Aa)</b><div style="font-size:13px;color:var(--muted)">Nút to rõ cho cô chú lớn tuổi</div></div>
          <button class="toggle ${s.largeFont ? "on" : ""}" data-toggle="largeFont"></button>
        </div>
      </div>
      <div style="flex:1"></div>
      <button class="btn-primary" id="btn-finish-onboard">Bắt đầu dùng Moni Kinh Doanh</button>
    </div>
  </div>`;
}

function renderHome() {
  const st = ui.state;
  const an = ui.analytics;
  const s = st.settings;
  const hide = s.hideMoney;
  const money = (v) => (hide ? "••••••••" : fmtVnd(v));

  if (s.largeFont) {
    return `<div class="screen bg-sage large-font-mode">
      ${statusBarHtml("9:41")}
      <div style="height:50px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px">
        <div style="display:flex;align-items:center;gap:8px"><b style="font-size:20px">Moni Kinh Doanh</b>${momoPill("sm")}</div>
        <button data-toggle="largeFont" style="height:36px;padding:0 13px;border-radius:18px;background:var(--pink);color:#fff;font-size:15px;font-weight:800;display:flex;align-items:center;gap:4px">Aa <span style="font-size:12px">Lớn</span></button>
      </div>
      <div class="scroll-body" style="gap:12px">
        <div class="card" style="padding:18px 20px;border-radius:22px;display:flex;flex-direction:column;gap:6px">
          <span style="font-size:17px;color:var(--muted);font-weight:600">Lời tháng 11 đến hôm nay</span>
          <div class="tabular" style="font-size:38px;font-weight:800;color:var(--pink);line-height:1.08">${money(an.netProfit)}</div>
          <span style="font-size:16px;font-weight:700;color:var(--green)">▲ Hơn tháng trước 8%</span>
        </div>
        <button class="card" data-nav="scan" style="height:86px;border-radius:22px;display:flex;align-items:center;gap:16px;padding:0 18px;text-align:left">
          ${momoIcon("camera_bill", 52)}<b style="font-size:21px">Chụp hóa đơn chợ</b>
        </button>
        <button class="card" data-nav="voice" style="height:86px;border-radius:22px;display:flex;align-items:center;gap:16px;padding:0 18px;text-align:left">
          ${momoIcon("ask_moni", 52)}<b style="font-size:21px">Nói tiền chợ</b>
        </button>
        <button data-nav="close_book" style="height:86px;border-radius:22px;background:var(--pink);color:#fff;display:flex;align-items:center;gap:16px;padding:0 18px;text-align:left;box-shadow:0 10px 22px -6px rgba(235,34,139,.42)">
          <div style="width:50px;height:50px;border-radius:16px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center"><span class="material-symbols-rounded" style="font-size:30px;font-variation-settings:'FILL' 1">task_alt</span></div>
          <div><b style="font-size:21px;display:block">Chốt sổ tối nay</b><span style="font-size:15px;color:#FCE7F3">30 giây là xong</span></div>
        </button>
        <button class="card" id="btn-open-today-exp" style="padding:15px 18px;display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:18px;color:#4B5563">Tiền chợ hôm nay</span>
          <b class="tabular" style="font-size:20px">${money(an.todayDirectCost)}</b>
        </button>
      </div>
      ${bottomNavHtml("home")}
      ${ui.showTodayExpensesModal ? renderTodayExpensesModal() : ""}
    </div>`;
  }

  const shop = st.shop;
  const curMonthNum = Number((an.month || shop.today.slice(0, 7)).split("-")[1]);
  const isToday = ui.homeTab === "today";
  const heroVal = isToday
    ? an.todayRevenue > 0
      ? an.todayProfit
      : -an.todayDirectCost
    : an.netProfit;

  let aiBannerHtml = "";
  if (an.isColdStart) {
    if (an.todayExpenseCount === 0) {
      aiBannerHtml = `<button data-nav="voice" style="background:linear-gradient(90deg,#FDE8F3 0%,#FEF3C7 100%);border-radius:13px;padding:10px 11px;display:flex;align-items:center;gap:9px;text-align:left">
        <span style="font-size:18px;flex:none">✨</span>
        <div style="flex:1;font-size:12.5px;line-height:1.38;color:var(--ink)">Ngày đầu của <b>${esc(shop.name)}</b>! Thử bấm <b>Nói chợ</b> hoặc <b>Chụp bill</b> khoản chi đầu tiên.</div>
        <span class="material-symbols-rounded" style="font-size:18px;color:var(--pink)">chevron_right</span>
      </button>`;
    } else if (an.todayRevenue === 0) {
      aiBannerHtml = `<button data-nav="close_book" style="background:linear-gradient(90deg,#FDE8F3 0%,#FEF3C7 100%);border-radius:13px;padding:10px 11px;display:flex;align-items:center;gap:9px;text-align:left">
        <span style="font-size:18px;flex:none">🌙</span>
        <div style="flex:1;font-size:12.5px;line-height:1.38;color:var(--ink)">Đã ghi <b>${an.todayExpenseCount} khoản chi</b> hôm nay. Bấm <b>Chốt sổ 30 giây</b> để tính lời thật!</div>
        <span class="material-symbols-rounded" style="font-size:18px;color:var(--pink)">chevron_right</span>
      </button>`;
    } else {
      aiBannerHtml = `<button data-nav="ledger" style="background:linear-gradient(90deg,#ECFDF5 0%,#FEF3C7 100%);border-radius:13px;padding:10px 11px;display:flex;align-items:center;gap:9px;text-align:left">
        <span style="font-size:18px;flex:none">🎉</span>
        <div style="flex:1;font-size:12.5px;line-height:1.38;color:var(--ink)">Đã chốt <b>${an.revenueDaysCount}/14 ngày</b>. Ghi đủ 14 ngày Moni sẽ bật AI Dự báo lời cuối tháng!</div>
        <span class="material-symbols-rounded" style="font-size:18px;color:var(--green)">chevron_right</span>
      </button>`;
    }
  } else {
    aiBannerHtml = `<button id="btn-open-insight" style="background:linear-gradient(90deg,#FDE8F3 0%,#FEF3C7 100%);border-radius:13px;padding:10px 11px;display:flex;align-items:center;gap:9px;text-align:left">
      <span style="font-size:18px;flex:none">🎯</span>
      <div style="flex:1;font-size:12.5px;line-height:1.38;color:var(--ink)">Thứ Hai lấy bớt <b>${an.avgMondayLeftoverBun} ký bún</b> để lời thêm <b>200k/tháng</b>. <b style="color:var(--pink)">Xem ngay!</b></div>
      <span class="material-symbols-rounded" style="font-size:18px;color:var(--pink)">chevron_right</span>
    </button>`;
  }

  return `<div class="screen bg-sage">
    ${statusBarHtml("9:41")}
    <!-- Top Search / Moni Kinh Doanh Pill -->
    <div style="flex:none;display:flex;align-items:center;gap:8px;padding:2px 14px 8px">
      <button data-nav="ask" style="flex:1;min-width:0;overflow:hidden;height:40px;border-radius:20px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.05);display:flex;align-items:center;gap:7px;padding:0 12px;text-align:left">
        <span class="material-symbols-rounded" style="font-size:19px;color:var(--pink);font-variation-settings:'FILL' 1">auto_awesome</span>
        <span style="flex:1;min-width:0;font-size:13px;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Moni Kinh Doanh · ${esc(shop.name)}</span>
      </button>
      <button id="btn-bell-insight" style="position:relative;width:38px;height:38px;border-radius:50%;background:rgba(31,18,34,.08);display:flex;align-items:center;justify-content:center;flex:none" aria-label="Gợi ý hôm nay">
        <span class="material-symbols-rounded" style="font-size:20px">notifications</span>
        <span style="position:absolute;top:-2px;right:-2px;min-width:17px;height:17px;border-radius:9px;background:var(--pink);color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 4px">1</span>
      </button>
      <button data-toggle="largeFont" style="width:38px;height:38px;border-radius:50%;background:rgba(31,18,34,.08);display:flex;align-items:center;justify-content:center;font-size:13.5px;font-weight:800;flex:none" title="Chế độ chữ lớn">Aa</button>
    </div>

    <div class="scroll-body" style="padding-top:2px;gap:11px">
      <!-- 4 Top Quick Actions -->
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center">
        <button data-nav="scan" style="display:flex;flex-direction:column;align-items:center;gap:5px">
          <div style="width:52px;height:52px;border-radius:16px;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,.05);display:flex;align-items:center;justify-content:center"><span class="material-symbols-rounded" style="font-size:24px;color:var(--pink)">photo_camera</span></div>
          <span style="font-size:11.5px;font-weight:700">Chụp bill</span>
        </button>
        <button data-nav="voice" style="display:flex;flex-direction:column;align-items:center;gap:5px">
          <div style="width:52px;height:52px;border-radius:16px;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,.05);display:flex;align-items:center;justify-content:center"><span class="material-symbols-rounded" style="font-size:24px;color:var(--pink)">mic</span></div>
          <span style="font-size:11.5px;font-weight:700">Nói chợ</span>
        </button>
        <button data-nav="vietqr" style="display:flex;flex-direction:column;align-items:center;gap:5px">
          <div style="width:52px;height:52px;border-radius:16px;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,.05);display:flex;align-items:center;justify-content:center"><span class="material-symbols-rounded" style="font-size:24px;color:var(--pink)">qr_code_2</span></div>
          <span style="font-size:11.5px;font-weight:700">Trả mối</span>
        </button>
        <button data-nav="close_book" style="display:flex;flex-direction:column;align-items:center;gap:5px">
          <div style="width:52px;height:52px;border-radius:16px;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,.05);display:flex;align-items:center;justify-content:center"><span class="material-symbols-rounded" style="font-size:24px;color:var(--pink)">task_alt</span></div>
          <span style="font-size:11.5px;font-weight:700">Chốt sổ</span>
        </button>
      </div>

      <!-- HERO CARD (MoMo 2026 Receipt-Style Card) -->
      <div class="card" style="overflow:hidden;border-radius:20px">
        <!-- 3-Column Strip -->
        <div style="display:grid;grid-template-columns:1.18fr 1fr 1fr;padding:11px 12px;border-bottom:1.5px dashed #E5E7EB" class="tabular">
          <button id="btn-open-today-exp" style="display:flex;flex-direction:column;gap:2px;padding-right:6px;border-right:1px solid #F0EEF2;text-align:left">
            <div style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--muted)"><span>Tiền chợ</span>${momoPill("xs")}</div>
            <b style="font-size:13px">${hide ? "••••" : fmtVnd(an.todayDirectCost)}</b>
          </button>
          <button data-nav="jars" style="display:flex;flex-direction:column;gap:2px;padding:0 7px;border-right:1px solid #F0EEF2;text-align:left">
            <span style="font-size:11px;color:var(--muted)">Hũ Mặt Bằng</span>
            <b style="font-size:13px;color:var(--pink)">${(s.rentJarBalance / 1e6).toFixed(1).replace(".", ",")} / ${(s.rentJarTarget / 1e6)}Tr</b>
          </button>
          <button data-nav="debt" style="display:flex;flex-direction:column;gap:2px;padding-left:7px;text-align:left">
            <span style="font-size:11px;color:var(--muted)">Khách nợ</span>
            <b style="font-size:13px;color:var(--green)">${hide ? "••••" : fmtVnd(an.receivableTotal)}</b>
          </button>
        </div>

        <div style="padding:12px 14px 13px;display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <button data-toggle="hideMoney" style="display:flex;align-items:center;gap:6px;min-width:0">
              <span style="width:18px;height:18px;border-radius:50%;background:#FCE7F3;color:var(--pink);display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;flex:none">◎</span>
              <b style="font-size:14.5px;white-space:nowrap">${isToday ? "Lời thật hôm nay" : "Lời thật đến hôm nay"}</b>
              <span class="material-symbols-rounded" style="font-size:16px;color:var(--muted)">${hide ? "visibility_off" : "visibility"}</span>
            </button>
            <span style="font-size:11px;font-weight:700;color:${an.isColdStart ? "var(--pink)" : "var(--green)"};background:${an.isColdStart ? "#FFF0F7" : "var(--green-soft)"};padding:3px 8px;border-radius:10px;white-space:nowrap;flex:none">
              ${isToday ? (an.todayRevenue > 0 ? "Đã chốt tối" : `${an.todayExpenseCount} khoản chi`) : an.isColdStart ? `Ngày ${Math.max(1, an.daysRecorded)}` : "+8% cùng kỳ T10"}
            </span>
          </div>

          <div style="display:inline-flex;align-self:flex-start;background:#F3F2F5;border-radius:12px;padding:2px;font-size:12px">
            <button data-hometab="today" style="padding:4px 11px;border-radius:10px;font-weight:700;white-space:nowrap;${isToday ? "background:#fff;color:var(--pink);box-shadow:0 1px 2px rgba(0,0,0,.06)" : "color:var(--muted)"}">Hôm nay</button>
            <button data-hometab="month" style="padding:4px 11px;border-radius:10px;font-weight:700;white-space:nowrap;${!isToday ? "background:#fff;color:var(--pink);box-shadow:0 1px 2px rgba(0,0,0,.06)" : "color:var(--muted)"}">Tháng ${curMonthNum}</button>
          </div>

          <div class="tabular" style="font-size:31px;font-weight:800;letter-spacing:-.025em;color:${isToday && an.todayRevenue === 0 ? "#6B7280" : "var(--pink)"};line-height:1.06;white-space:nowrap">
            ${isToday && an.todayRevenue === 0 ? "Chưa chốt thu" : money(heroVal)}
          </div>

          <div class="tabular" style="display:flex;flex-direction:column;gap:4px;font-size:12.5px">
            ${
              isToday
                ? `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Doanh thu hôm nay</span><b style="color:var(--green)">${an.todayRevenue > 0 ? "+" + money(an.todayRevenue) : "Chưa nhập"}</b></div>
                   <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Tiền chợ hôm nay (${an.todayExpenseCount} khoản)</span><b style="color:var(--rose)">−${money(an.todayDirectCost)}</b></div>
                   <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Chia đều hôm nay (mặt bằng + gas)</span><b style="color:var(--rose)">−${money(an.todayAmortizedCost)}</b></div>`
                : `<div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Tổng doanh thu tháng ${curMonthNum}</span><b style="color:var(--green)">+${money(an.totalRevenue)}</b></div>
                   <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Chi phí nhập hàng &amp; tiền chợ</span><b style="color:var(--rose)">−${money(an.totalDirectCost)}</b></div>
                   <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Chia đều mặt bằng &amp; gas</span><b style="color:var(--rose)">−${money(an.totalAmortizedCost)}</b></div>`
            }
          </div>

          <button class="btn-soft" data-nav="close_book">
            <span class="material-symbols-rounded" style="font-size:18px;font-variation-settings:'FILL' 1">task_alt</span>
            ${an.todayRevenue > 0 ? "Xem lại kết quả chốt sổ tối nay" : "Chốt sổ tối nay · 30 giây"}
          </button>

          ${aiBannerHtml}
        </div>
      </div>

      <!-- 4x2 SIGNATURE MOMO MULTI-COLOR ICON GRID -->
      <div class="card" style="padding:13px 6px 11px;border-radius:20px;display:grid;grid-template-columns:repeat(4,1fr);row-gap:11px;column-gap:4px;text-align:center">
        <button data-nav="scan" style="display:flex;flex-direction:column;align-items:center;gap:4px">${momoIcon("camera_bill", 36)}<span style="font-size:11px;font-weight:600;line-height:1.2">Chụp hóa<br>đơn chợ</span></button>
        <button data-nav="vietqr" style="display:flex;flex-direction:column;align-items:center;gap:4px">${momoIcon("vietqr_bank", 36)}<span style="font-size:11px;font-weight:600;line-height:1.2">Trả mối<br>VietQR</span></button>
        <button data-nav="export" style="display:flex;flex-direction:column;align-items:center;gap:4px"><div style="position:relative;display:inline-flex">${momoIcon("s1a_ledger", 36)}<span style="position:absolute;top:-5px;right:-10px;background:var(--pink);color:#fff;font-size:9px;font-weight:800;padding:1px 5px;border-radius:7px">S1a</span></div><span style="font-size:11px;font-weight:600;line-height:1.2">Xuất sổ<br>Excel/Thuế</span></button>
        <button data-nav="debt" style="display:flex;flex-direction:column;align-items:center;gap:4px">${momoIcon("debt_book", 36)}<span style="font-size:11px;font-weight:600;line-height:1.2">Sổ nợ<br>2 chiều</span></button>
        <button data-nav="ask" style="display:flex;flex-direction:column;align-items:center;gap:4px">${momoIcon("ask_moni", 36)}<span style="font-size:11px;font-weight:600;line-height:1.2">Hỏi Moni<br>luật 2026</span></button>
        <button data-nav="jars" style="display:flex;flex-direction:column;align-items:center;gap:4px">${momoIcon("tui_than_tai", 36)}<span style="font-size:11px;font-weight:600;line-height:1.2">Hũ Túi<br>Thần Tài</span></button>
        <button data-nav="scam" style="display:flex;flex-direction:column;align-items:center;gap:4px"><div style="position:relative;display:inline-flex">${momoIcon("scam_shield", 36)}<span style="position:absolute;top:-5px;right:-10px;background:#10B981;color:#fff;font-size:9px;font-weight:800;padding:1px 5px;border-radius:7px">Mới</span></div><span style="font-size:11px;font-weight:600;line-height:1.2">Chống lừa<br>đảo thuế</span></button>
        <button data-nav="tax_shield" style="display:flex;flex-direction:column;align-items:center;gap:4px">${momoIcon("lock", 36)}<span style="font-size:11px;font-weight:600;line-height:1.2">Tách tiền<br>cá nhân</span></button>
      </div>
    </div>
    ${bottomNavHtml("home")}
    ${ui.showInsightModal ? renderInsightModal() : ""}
    ${ui.showTodayExpensesModal ? renderTodayExpensesModal() : ""}
  </div>`;
}

function renderInsightModal() {
  const an = ui.analytics;
  return `<div class="modal-backdrop" id="modal-close-bg">
    <div class="sheet">
      <div class="sheet-handle"></div>
      <div style="display:flex;align-items:center;justify-content:space-between">
        <span style="font-size:12px;font-weight:800;color:var(--pink);background:#FFF0F7;padding:4px 10px;border-radius:10px">🎯 GỢI Ý SÁNG NAY · 1/1</span>
        <button id="btn-close-insight" style="color:var(--muted)"><span class="material-symbols-rounded">close</span></button>
      </div>
      <div style="font-size:22px;font-weight:800;line-height:1.2">Thứ Hai lấy bớt 3 ký bún</div>
      <div style="background:#FAFAFC;border:1px solid var(--border);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px">
        <span style="font-size:13px;font-weight:700;color:#374151">Bún dư theo thứ · 4 tuần qua</span>
        <div style="display:flex;align-items:flex-end;gap:8px;height:82px">
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><span style="font-size:11.5px;font-weight:800;color:#B45309;background:#FEF3C7;padding:2px 5px;border-radius:6px">${an.avgMondayLeftoverBun}kg</span><div style="width:100%;height:54px;border-radius:8px;background:linear-gradient(180deg,#F59E0B,#D97706)"></div></div>
          <div style="flex:1"><div style="width:100%;height:10px;border-radius:4px;background:#E5E7EB"></div></div>
          <div style="flex:1"><div style="width:100%;height:8px;border-radius:4px;background:#E5E7EB"></div></div>
          <div style="flex:1"><div style="width:100%;height:10px;border-radius:4px;background:#E5E7EB"></div></div>
          <div style="flex:1"><div style="width:100%;height:11px;border-radius:4px;background:#E5E7EB"></div></div>
          <div style="flex:1"><div style="width:100%;height:6px;border-radius:4px;background:#E5E7EB"></div></div>
          <div style="flex:1"><div style="width:100%;height:5px;border-radius:4px;background:#E5E7EB"></div></div>
        </div>
        <div style="display:flex;gap:8px;font-size:12px;color:var(--muted);text-align:center"><span style="flex:1;font-weight:800;color:#B45309">T2</span><span style="flex:1">T3</span><span style="flex:1">T4</span><span style="flex:1">T5</span><span style="flex:1">T6</span><span style="flex:1">T7</span><span style="flex:1">CN</span></div>
      </div>
      <div style="font-size:14.5px;line-height:1.5;color:#4B5563">4 thứ Hai gần nhất cô dư trung bình <b>${an.avgMondayLeftoverBun} ký bún</b>. Các ngày khác dư chưa tới nửa ký.</div>
      <div style="display:flex;justify-content:space-between;align-items:center;background:linear-gradient(90deg,#ECFDF5,#FEF3C7);border-radius:14px;padding:11px 14px"><span style="font-size:13.5px;color:#065F46;font-weight:600">Tiết kiệm dự kiến</span><b style="font-size:16px;color:var(--green)">+180 – 200k/tháng</b></div>
      <div style="display:flex;gap:10px">
        <button class="btn-secondary" style="flex:1" id="btn-insight-skip">Bỏ qua</button>
        <button class="btn-primary" style="flex:1.5" id="btn-insight-accept">Sẽ làm thử</button>
      </div>
    </div>
  </div>`;
}

function renderTodayExpensesModal() {
  const today = ui.state.shop.today;
  const list = ui.state.expenses.filter((e) => e.date === today);
  return `<div class="modal-backdrop" id="modal-today-bg">
    <div class="sheet">
      <div class="sheet-handle"></div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <b style="font-size:18px">Tiền chợ hôm nay (23/11)</b>
        <button id="btn-close-today" style="color:var(--muted)"><span class="material-symbols-rounded">close</span></button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${list
          .map(
            (e) => `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#FAFAFC;border-radius:14px;border:1px solid var(--border)">
            ${momoIcon(e.category || "other", 34)}
            <div style="flex:1;min-width:0">
              <b style="font-size:14.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</b>
              <span style="font-size:12.5px;color:var(--muted)">${esc(e.vendor || "Chợ sáng")}${e.spreadDays > 1 ? ` · Chia ${e.spreadDays} ngày` : ""}${e.source === "momo_auto" ? " · ⚡ MoMo tự ghi" : ""}</span>
            </div>
            <b class="tabular" style="font-size:14.5px;color:var(--pink)">${fmtVnd(e.amount)}</b>
          </div>`
          )
          .join("")}
      </div>
      <div style="display:flex;gap:10px;margin-top:4px">
        <button class="btn-secondary" style="flex:1" data-nav="scan">Chụp bill</button>
        <button class="btn-primary" style="flex:1" data-nav="voice">Nói thêm</button>
      </div>
    </div>
  </div>`;
}

// ============================================================================
// VOICE & CONFIRM EXPENSE / DEBT
// ============================================================================
function renderVoice() {
  const waves = [14, 24, 38, 22, 46, 54, 34, 20, 42, 58, 48, 28, 18, 36, 52, 60, 40, 24, 32, 48, 36, 22, 16];
  const ind = ui.state?.shop?.industry || "food";
  const samples = (INDUSTRY_PRESETS[ind] || INDUSTRY_PRESETS.food).voiceSamples;
  return `<div class="screen bg-dark">
    ${statusBarHtml("9:41", true)}
    <div style="height:46px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px">
      <button data-nav="home" style="width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:#fff"><span class="material-symbols-rounded">close</span></button>
      <span style="font-size:15px;font-weight:700;color:#FCE7F3">Moni Kinh Doanh · Nói 1 mạch</span>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="align-items:center;padding:10px 18px 20px;gap:14px">
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:96px;height:96px;margin-top:4px">
        ${ui.recording ? `<div style="position:absolute;inset:0;border-radius:50%;background:rgba(235,34,139,.35);animation:pulseRing 1.6s ease-out infinite"></div>` : ""}
        ${moniSvg(68, "listen")}
      </div>
      <div style="font-size:14px;font-weight:600;color:#F9A8D4">${ui.parsingVoice ? "Moni AI đang tách từng món…" : ui.recording ? "Moni đang nghe cô nói…" : "Bấm mic nói hoặc chọn câu mẫu bên dưới"}</div>

      <!-- Editable Voice / Text Box -->
      <textarea id="voice-input" rows="3" placeholder='Ví dụ: "5 ký thịt 680, bún 150, đổi gas 450"' style="width:100%;border-radius:18px;border:1.5px solid rgba(255,255,255,.22);background:rgba(255,255,255,.10);color:#fff;padding:13px 15px;font-size:17px;font-weight:600;line-height:1.4;resize:none;outline:none;text-align:center">${esc(ui.voiceText)}</textarea>

      ${
        ui.recording || ui.parsingVoice
          ? `<div style="display:flex;align-items:center;gap:4px;height:50px">
              ${waves.map((h, i) => `<div class="wave-bar" style="height:${h}px;animation-delay:-${(i % 8) * 0.12}s"></div>`).join("")}
            </div>`
          : ""
      }

      <!-- 1-tap sample phrases for Judges -->
      <div style="width:100%;display:flex;flex-direction:column;gap:7px">
        <span style="font-size:12px;font-weight:700;color:#F9A8D4;letter-spacing:.04em">CÂU MẪU BẤM THỬ NHANH (GỌI AI THẬT)</span>
        <div style="display:flex;flex-direction:column;gap:7px">
          ${samples
            .map(
              (s) => `<button class="sample-voice-btn" data-sample="${esc(s)}" style="text-align:left;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:9px 13px;font-size:13.5px;color:#fff;line-height:1.38">“${esc(s)}”</button>`
            )
            .join("")}
        </div>
      </div>

      <div style="flex:1"></div>

      <!-- Record Mic Button + Submit Button -->
      <div style="width:100%;display:flex;align-items:center;gap:12px;justify-content:center;padding-top:4px">
        <button id="btn-mic-toggle" style="width:68px;height:68px;border-radius:50%;background:${ui.recording ? "#fff" : "var(--pink)"};color:${ui.recording ? "var(--pink)" : "#fff"};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 8px rgba(235,34,139,.25);flex:none">
          <span class="material-symbols-rounded" style="font-size:32px;font-variation-settings:'FILL' 1">${ui.recording ? "stop" : "mic"}</span>
        </button>
        <button id="btn-parse-voice" class="btn-primary" style="flex:1;height:56px" ${ui.parsingVoice ? "disabled" : ""}>
          ${ui.parsingVoice ? `<span class="spinner"></span>Đang tách món…` : `Tách món bằng AI`}
        </button>
      </div>
    </div>
  </div>`;
}

function renderConfirmExpense() {
  const items = ui.pendingExpenses;
  const todayImpact = items.reduce(
    (s, e) => s + Math.round((Number(e.amount) || 0) / Math.max(1, Number(e.spreadDays) || 1)),
    0
  );

  return `<div class="screen bg-blush">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="voice"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Xác nhận tiền chợ</div>
      <button class="back-btn" data-nav="voice"><span class="material-symbols-rounded" style="font-size:20px;color:var(--pink)">mic</span></button>
    </div>

    <div class="scroll-body" style="gap:10px">
      <div style="display:flex;gap:10px;align-items:center">
        ${moniSvg(34, "happy")}
        <div class="card" style="border-radius:4px 16px 16px 16px;padding:10px 13px;font-size:14px;line-height:1.4">
          ${esc(ui.pendingNote || `Moni tách được ${items.length} món.`)}
        </div>
      </div>

      ${ui.pendingPriceAlerts
        .map(
          (a) => `<div style="background:#FEF2F2;border:1.5px solid #FCA5A5;border-radius:16px;padding:11px 13px;display:flex;gap:9px;align-items:flex-start">
          <span class="material-symbols-rounded" style="color:var(--red);font-size:22px;font-variation-settings:'FILL' 1">warning</span>
          <div style="font-size:13.5px;line-height:1.4;color:#991B1B"><b>Cảnh báo giá mối tăng:</b> ${esc(a.message)}</div>
        </div>`
        )
        .join("")}

      ${items
        .map((e, idx) => {
          const lowConf = Number(e.confidence || 1) < 0.8;
          const spread = Number(e.spreadDays || 1);
          const perDay = Math.round((Number(e.amount) || 0) / Math.max(1, spread));
          return `<div class="card" style="padding:13px 15px;display:flex;flex-direction:column;gap:9px;${lowConf ? "background:#FFFBEB;border:2px solid #F59E0B;" : ""}">
            <div style="display:flex;align-items:center;gap:11px">
              ${momoIcon(e.category || "other", 38)}
              <div style="flex:1;min-width:0">
                <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
                  <b style="font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</b>
                  <b class="tabular" style="font-size:16px;color:var(--ink);white-space:nowrap">${fmtVnd(e.amount)}</b>
                </div>
                <span style="font-size:13px;color:var(--muted)">${e.qty ? `${e.qty} ${esc(e.unit || "")} · ` : ""}${esc(e.vendor || "Chợ sáng")}</span>
              </div>
            </div>
            ${
              lowConf && e.clarifyQuestion
                ? `<div style="font-size:13.5px;color:#B45309;font-weight:700">❓ ${esc(e.clarifyQuestion)}</div>
                   <div style="display:flex;gap:7px;flex-wrap:wrap">
                     ${(e.clarifyOptions || ["10 ký", "12 ký", "Bỏ qua"])
                       .map(
                         (opt) => `<button class="clarify-opt" data-idx="${idx}" data-opt="${esc(opt)}" style="background:#fff;border:1.5px solid #F59E0B;border-radius:11px;padding:6px 12px;font-size:13.5px;font-weight:700">${esc(opt)}</button>`
                       )
                       .join("")}
                   </div>`
                : ""
            }
            ${
              spread > 1
                ? `<div style="background:#FAFAFC;border:1px solid var(--border);border-radius:13px;padding:10px 12px;display:flex;flex-direction:column;gap:8px">
                    <div style="font-size:13px;color:#4B5563">Dùng nhiều ngày, Moni tự <b>chia đều</b> vào từng ngày:</div>
                    <div style="display:flex;align-items:center;justify-content:space-between">
                      <div style="display:flex;align-items:center;border:1.5px solid #E5E7EB;border-radius:11px;background:#fff;overflow:hidden">
                        <button class="spread-dec" data-idx="${idx}" style="width:34px;height:34px;font-size:18px;font-weight:700;color:var(--pink)">−</button>
                        <b style="font-size:14px;padding:0 6px">${spread} ngày</b>
                        <button class="spread-inc" data-idx="${idx}" style="width:34px;height:34px;font-size:18px;font-weight:700;color:var(--pink)">+</button>
                      </div>
                      <b class="tabular" style="font-size:15px;color:var(--pink)">${fmtVnd(perDay)}/ngày</b>
                    </div>
                    <div style="display:flex;gap:2px;height:7px">
                      ${Array.from({ length: Math.min(spread, 15) }, (_, i) => `<div style="flex:1;border-radius:3px;background:${i === 0 ? "var(--pink)" : "#FBCFE8"}"></div>`).join("")}
                    </div>
                  </div>`
                : ""
            }
          </div>`;
        })
        .join("")}
    </div>

    <div style="flex:none;background:#fff;border-top:1px solid var(--border);padding:12px 16px 24px;display:flex;flex-direction:column;gap:10px">
      <div style="background:#FFF0F7;border-radius:12px;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;font-size:14px">
        <span style="color:#574B5A">Tính vào chi phí hôm nay</span>
        <b class="tabular" style="color:var(--pink);font-size:16px">${fmtVnd(todayImpact)}</b>
      </div>
      <button class="btn-primary" id="btn-save-expenses">Xác nhận lưu ${items.length} món vào sổ</button>
    </div>
  </div>`;
}

function renderConfirmDebt() {
  const debts = ui.pendingDebts;
  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="voice"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Xác nhận ghi nợ</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:11px">
      ${
        ui.pendingTranscript
          ? `<div style="background:linear-gradient(135deg,#240818,#4B1033);color:#fff;border-radius:16px;padding:13px 15px;font-size:14.5px;line-height:1.45;font-weight:600">“${esc(ui.pendingTranscript)}”</div>`
          : ""
      }
      ${debts
        .map((d) => {
          const isPay = d.direction === "payable";
          return `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:8px;border-left:4px solid ${isPay ? "var(--pink)" : "var(--green)"}">
            <span style="font-size:12px;font-weight:800;color:${isPay ? "var(--pink)" : "var(--green)"}">${isPay ? "↗ QUÁN NỢ MỐI" : "↙ KHÁCH NỢ QUÁN"}</span>
            <div style="display:flex;align-items:center;gap:8px">
              ${isPay ? momoIcon(d.category || "meat", 30) : ""}
              <b style="flex:1;min-width:0;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.person)}</b>
              <b class="tabular" style="flex:none;font-size:15.5px;color:${isPay ? "var(--pink)" : "var(--green)"};white-space:nowrap">${fmtVnd(d.amount)}</b>
            </div>
            <span style="font-size:13px;color:var(--muted)">Hẹn trả: <b>${esc(d.dueLabel || "Cuối tuần")}</b></span>
            ${
              isPay
                ? `<div style="background:#FAFAFC;border:1px solid var(--border);border-radius:11px;padding:9px 11px;font-size:13px;color:#374151;line-height:1.4">Hàng đã lấy về dùng, Moni tự <b>tính vào tiền chợ tuần này</b> để lời mỗi tối không bị cao ảo.</div>`
                : ""
            }
          </div>`;
        })
        .join("")}
    </div>
    <div style="flex:none;padding:12px 16px 24px;background:#fff;border-top:1px solid var(--border)">
      <button class="btn-primary" id="btn-save-debts">Ghi ${debts.length} khoản vào Sổ nợ</button>
    </div>
  </div>`;
}

// ============================================================================
// HANDWRITTEN RECEIPT SCANNER (REAL VISION AI)
// ============================================================================
function renderScan() {
  const res = ui.scanResult;
  return `<div class="screen" style="background:#140B10;color:#fff">
    ${statusBarHtml("9:41", true)}
    <div style="height:46px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px;z-index:3">
      <button data-nav="home" style="width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.12);display:flex;align-items:center;justify-content:center;color:#fff"><span class="material-symbols-rounded">close</span></button>
      <span style="font-size:15.5px;font-weight:700">Chụp hóa đơn chợ viết tay</span>
      <label for="receipt-file-input" style="width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;cursor:pointer" title="Tải ảnh lên"><span class="material-symbols-rounded" style="font-size:20px">add_photo_alternate</span></label>
      <input id="receipt-file-input" type="file" accept="image/*" capture="environment" style="display:none" />
    </div>

    <!-- Camera / Image Preview Stage -->
    <div style="position:relative;flex:1;min-height:210px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 20px;gap:12px">
      ${
        ui.scanImage
          ? `<div style="position:relative;max-height:260px;max-width:240px;border-radius:12px;overflow:hidden;box-shadow:0 16px 36px rgba(0,0,0,.5)">
              <img src="${ui.scanImage}" alt="Hóa đơn chợ" style="display:block;max-height:260px;max-width:240px;object-fit:contain" />
              ${ui.scanning ? `<div class="scan-laser"></div>` : ""}
            </div>`
          : `<div style="width:240px;height:210px;border:2px dashed rgba(244,114,182,.55);border-radius:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:16px">
              <span class="material-symbols-rounded" style="font-size:44px;color:#F472B6">document_scanner</span>
              <div style="font-size:14px;color:#FCE7F3;line-height:1.45">Chụp tờ giấy tiền chợ viết tay thật hoặc chọn 1 hóa đơn mẫu bên dưới để AI đọc ngay</div>
            </div>`
      }
      ${
        !res
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
              <label for="receipt-file-input" style="background:var(--pink);color:#fff;padding:9px 15px;border-radius:16px;font-size:13.5px;font-weight:700;display:inline-flex;align-items:center;gap:6px;cursor:pointer">
                <span class="material-symbols-rounded" style="font-size:18px">photo_camera</span>Chụp / Chọn ảnh
              </label>
              <button class="sample-receipt-btn" data-sample-id="sample_veg" style="background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);color:#fff;padding:9px 13px;border-radius:16px;font-size:13px;font-weight:600">📄 Phiếu rau chợ</button>
              <button class="sample-receipt-btn" data-sample-id="sample_meat" style="background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);color:#fff;padding:9px 13px;border-radius:16px;font-size:13px;font-weight:600">🥩 Phiếu mối thịt</button>
            </div>`
          : ""
      }
    </div>

    <!-- Bottom Sheet OCR Results -->
    ${
      ui.scanning
        ? `<div class="sheet" style="color:var(--ink);align-items:center;padding:24px 18px 30px">
            <div class="spinner pink" style="width:28px;height:28px;border-width:3px"></div>
            <b style="font-size:16px">Moni AI đang đọc chữ viết tay…</b>
            <span style="font-size:13.5px;color:var(--muted)">Tự khoanh vùng từng dòng &amp; kiểm tra chữ mờ</span>
          </div>`
        : res
        ? `<div class="sheet" style="color:var(--ink)">
            <div class="sheet-handle"></div>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div><b style="font-size:17px">Moni đọc được ${res.items.length} món</b><div style="font-size:12.5px;color:var(--muted)">${esc(res.vendor || "Chợ sáng")}</div></div>
              <span style="font-size:12px;font-weight:700;color:var(--green);background:var(--green-soft);padding:3px 9px;border-radius:10px">⚡ ${res.elapsedSec}s</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px">
              ${res.items
                .map((it) => {
                  const warn = Number(it.confidence || 1) < 0.8;
                  return `<div style="display:flex;align-items:center;gap:10px;padding:8px ${warn ? "10px" : "2px"};border-radius:12px;${warn ? "background:#FFFBEB;border:1.5px solid #F59E0B;" : "border-bottom:1px solid #F3F4F6;"}">
                    ${momoIcon(it.category || "veg", 28)}
                    <div style="flex:1;min-width:0">
                      <b style="font-size:14.5px">${esc(it.name)}${it.qty > 1 ? ` · ${it.qty} ${esc(it.unit || "")}` : ""}</b>
                      ${warn ? `<div style="font-size:12px;color:#B45309;font-weight:700">${esc(it.note || "chữ mờ, cô xem lại")}</div>` : ""}
                    </div>
                    <b class="tabular" style="font-size:14.5px">${fmtVnd(it.amount)}</b>
                  </div>`;
                })
                .join("")}
            </div>
            <div style="display:flex;gap:10px;margin-top:4px">
              <button class="btn-secondary" style="flex:1" id="btn-rescan">Chụp lại</button>
              <button class="btn-primary" style="flex:1.8" id="btn-save-scan">Lưu ${fmtVnd(res.total || res.items.reduce((s, i) => s + Number(i.amount), 0))}</button>
            </div>
          </div>`
        : ""
    }
  </div>`;
}

// ============================================================================
// VIETQR SUPPLIER PAYMENT (Why MoMo!)
// ============================================================================
function renderVietQR() {
  const vendors = [
    { name: "Cô Hạnh · thịt heo", cat: "meat", amount: 650000, bank: "Vietcombank · 007100123456" },
    { name: "Chú Tư · xương ống", cat: "meat", amount: 320000, bank: "ACB · 88219402" },
    { name: "Lò bún Bà Năm", cat: "noodle", amount: 150000, bank: "Techcombank · 1903445512" },
  ];
  return `<div class="screen bg-blush">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="home"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Trả mối qua VietQR</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:11px">
      <div class="card" style="padding:14px;display:flex;gap:11px;align-items:center;border:1.5px solid #FBCFE8">
        ${momoIcon("vietqr_bank", 42)}
        <div style="font-size:13.5px;line-height:1.45;color:#4B5563"><b>Chuyển tiền mối sỉ qua MoMo</b> (kể cả khi mối dùng ngân hàng khác) → Moni <b>tự động ghi vào sổ tiền chợ</b> và tích điểm tín dụng trả mối đúng hạn.</div>
      </div>

      ${vendors
        .map(
          (v, idx) => `<div class="card" style="padding:14px;display:flex;align-items:center;gap:11px">
          ${momoIcon(v.cat, 40)}
          <div style="flex:1;min-width:0">
            <b style="font-size:15px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(v.name)}</b>
            <span style="font-size:12.5px;color:var(--muted)">${esc(v.bank)}</span>
          </div>
          <button class="pay-vendor-btn" data-vidx="${idx}" data-vname="${esc(v.name)}" data-vcat="${v.cat}" data-vamt="${v.amount}" style="background:var(--pink);color:#fff;padding:8px 13px;border-radius:14px;font-size:13px;font-weight:700;white-space:nowrap">Trả ${fmtNum(v.amount)}đ</button>
        </div>`
        )
        .join("")}
    </div>
  </div>`;
}

// ============================================================================
// CLOSE BOOK 30s CONVERSATIONAL AGENT
// ============================================================================
function renderCloseBook() {
  if (ui.closeDone && ui.closeResult) {
    const r = ui.closeResult;
    return `<div class="screen bg-blush">
      ${statusBarHtml("21:03")}
      <div class="topbar">
        <button class="back-btn" data-nav="home"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
        <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Kết quả chốt sổ</div>
        <span style="font-size:12px;font-weight:700;color:var(--green);background:var(--green-soft);padding:4px 9px;border-radius:10px">Xong 38s</span>
      </div>
      <div class="scroll-body" style="gap:11px">
        <div class="card" style="overflow:hidden;border-radius:22px">
          <div style="padding:16px 18px 14px;border-bottom:1.5px dashed #E5E7EB">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span style="font-size:14px;color:var(--muted);font-weight:600">Lời thật hôm nay · 23/11</span>
              <span style="font-size:12px;font-weight:700;color:var(--green);background:var(--green-soft);padding:3px 8px;border-radius:8px">${r.skipped ? "Đã lưu tiền chợ" : "Có lãi"}</span>
            </div>
            <div class="tabular" style="font-size:36px;font-weight:800;color:${r.skipped ? "var(--ink)" : "var(--green)"};margin-top:4px">${r.skipped ? "Đã khóa sổ" : "+" + fmtVnd(r.todayProfit)}</div>
          </div>
          <div class="tabular" style="padding:11px 18px 14px;display:flex;flex-direction:column;gap:7px;font-size:14.5px">
            <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Doanh thu hôm nay</span><b style="color:var(--green)">${r.skipped ? "Đã bỏ qua" : "+" + fmtVnd(r.todayRev)}</b></div>
            <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Tiền chợ hôm nay</span><b style="color:var(--rose)">−${fmtVnd(r.todayDirect)}</b></div>
            <div style="display:flex;justify-content:space-between"><span style="color:var(--muted)">Chia đều (mặt bằng + gas)</span><b style="color:var(--rose)">−${fmtVnd(r.todayAmort)}</b></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #F3F4F6;padding-top:8px;font-weight:800"><span>Lời tháng 11 đến nay</span><span style="color:var(--pink)">${fmtVnd(ui.analytics.netProfit)}</span></div>
          </div>
        </div>

        <div class="card" style="padding:12px 14px;font-size:14.5px;line-height:1.48">${esc(r.note)}</div>

        <div class="card" style="padding:12px 14px;display:flex;align-items:center;gap:11px;border:1.5px solid #FBCFE8">
          ${momoIcon("tui_than_tai", 40)}
          <div style="flex:1">
            <b style="font-size:14.5px">Cất 200.000đ vào Hũ Mặt Bằng?</b>
            <div style="font-size:12.5px;color:var(--pink);font-weight:700">${ui.jarDepositedToday ? "✓ Đã cất vào Hũ · Túi Thần Tài +4%/năm" : "Túi Thần Tài +4%/năm · Bấm thử ngay"}</div>
          </div>
          <button class="toggle ${ui.jarDepositedToday ? "on" : ""}" id="btn-close-deposit-jar"></button>
        </div>
      </div>
      <div style="flex:none;padding:12px 16px 24px;display:flex;gap:10px">
        <button class="btn-secondary" style="flex:1" id="btn-reclose">Chốt lại</button>
        <button class="btn-primary" style="flex:2" data-nav="home">Về Trang chủ</button>
      </div>
    </div>`;
  }

  return `<div class="screen bg-page">
    ${statusBarHtml("21:02")}
    <div style="height:56px;flex:none;display:flex;align-items:center;gap:10px;padding:0 14px;background:#fff;border-bottom:1px solid var(--border)">
      <button data-nav="home"><span class="material-symbols-rounded" style="font-size:21px">arrow_back_ios_new</span></button>
      ${moniSvg(34, "happy")}
      <div style="flex:1"><b style="font-size:16px">Chốt sổ hôm nay</b><div style="font-size:12.5px;color:var(--muted)">Thứ Hai 23/11 · Bước ${Math.min(ui.closeStep, 3)}/3</div></div>
      <div style="display:flex;gap:4px">
        ${[1, 2, 3].map((n) => `<div style="width:16px;height:6px;border-radius:3px;background:${n <= ui.closeStep ? "var(--pink)" : "#F5C6DE"}"></div>`).join("")}
      </div>
    </div>

    <div class="scroll-body" id="close-chat-scroll" style="gap:9px;padding-bottom:12px">
      ${ui.closeMessages
        .map((m) => {
          if (m.type === "summary_intro") {
            return `<div class="bubble-bot" style="max-width:92%">
              <div style="margin-bottom:7px">${esc(m.text)}</div>
              <div class="tabular" style="display:flex;flex-direction:column;gap:4px;font-size:13.5px;background:#FAFAFC;padding:9px 11px;border-radius:12px;border:1px solid var(--border)">
                ${m.items.map((i) => `<div style="display:flex;justify-content:space-between;gap:8px"><span>${esc(i.name)}${i.source === "momo_auto" ? " ⚡" : ""}</span><b>${fmtNum(i.amount)}</b></div>`).join("")}
                <div style="display:flex;justify-content:space-between;border-top:1.5px dashed #E5E7EB;padding-top:5px;margin-top:2px;font-weight:800"><span>Tổng tiền chợ</span><span style="color:var(--pink)">${fmtVnd(m.total)}</span></div>
              </div>
            </div>`;
          }
          return `<div class="${m.role === "user" ? "bubble-user" : "bubble-bot"}">${esc(m.text)}</div>`;
        })
        .join("")}
      ${ui.closeBusy ? `<div class="bubble-bot" style="display:flex;align-items:center;gap:8px"><span class="spinner pink"></span>Moni đang ghi sổ…</div>` : ""}
    </div>

    ${
      ui.closeChips.length
        ? `<div class="chip-row" style="padding:6px 14px">
            ${ui.closeChips.map((c) => `<button class="chip ${c !== "Bỏ qua" ? "pink" : ""} close-chip" data-text="${esc(c)}">${esc(c)}</button>`).join("")}
          </div>`
        : ""
    }

    <form id="close-chat-form" style="flex:none;display:flex;align-items:center;gap:8px;padding:8px 14px 22px;background:#fff;border-top:1px solid var(--border)">
      <input id="close-chat-input" class="field-input" style="border-radius:22px;padding:10px 15px" placeholder="Nhập hoặc bấm gợi ý phía trên…" autocomplete="off" />
      <button type="submit" style="width:46px;height:46px;border-radius:50%;background:var(--pink);color:#fff;display:flex;align-items:center;justify-content:center;flex:none"><span class="material-symbols-rounded" style="font-size:22px">send</span></button>
    </form>
  </div>`;
}

// ============================================================================
// PROFIT DASHBOARD (LỜI LỖ)
// ============================================================================
function renderLedger() {
  const an = ui.analytics;
  const maxP = Math.max(...an.dailySeries.map((d) => Math.max(d.profit, 100000)), 950000);
  const cats = an.categoryTotals;
  const totalCat = Object.values(cats).reduce((a, b) => a + b, 0) || 1;
  const selDay = ui.selectedBarDay
    ? an.dailySeries.find((d) => d.day === ui.selectedBarDay)
    : null;

  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <div style="flex:1;font-size:21px;font-weight:800">Lời lỗ</div>
      <div style="display:flex;background:#ECEAF0;border-radius:14px;padding:3px">
        ${(ui.state.isDemoProfile
          ? [["2026-09", "T9"], ["2026-10", "T10"], ["2026-11", "T11"]]
          : [[ui.state.shop.today.slice(0, 7), `T${Number(ui.state.shop.today.slice(5, 7))}`]]
        )
          .map(
            ([m, lbl]) => `<button class="month-switch" data-month="${m}" style="padding:5px 11px;font-size:13px;font-weight:700;border-radius:11px;${ui.selectedMonth === m ? "background:#fff;color:var(--pink);box-shadow:0 1px 3px rgba(0,0,0,.08)" : "color:var(--muted)"}">${lbl}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="scroll-body" style="gap:10px">
      <div class="card" style="padding:15px 15px 13px;display:flex;flex-direction:column;gap:9px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <span style="font-size:13px;color:var(--muted);font-weight:600">Lời thật tháng ${Number(ui.selectedMonth.split("-")[1])}</span>
            <div class="tabular" style="font-size:30px;font-weight:800;color:var(--pink);line-height:1.08">${fmtVnd(an.netProfit)}</div>
          </div>
          <span style="font-size:12px;font-weight:700;color:var(--green);background:var(--green-soft);padding:4px 8px;border-radius:10px">+8% T10</span>
        </div>

        <!-- Selected day tooltip OR default Monday highlight -->
        <div style="background:#FFFBEB;border:1.5px solid #F59E0B;color:#92400E;font-size:12px;font-weight:700;padding:5px 10px;border-radius:10px;display:flex;justify-content:space-between;align-items:center">
          ${
            selDay
              ? `<span>Ngày ${selDay.day}/${Number(ui.selectedMonth.split("-")[1])}${selDay.isForecast ? " (Dự báo)" : ""}: Lời <b>${fmtVnd(selDay.profit)}</b></span><span style="font-weight:500">${selDay.revenue ? `Thu ${fmtNum(selDay.revenue)}` : "Ước tính"}</span>`
              : `<span>💡 Cột vàng = Thứ Hai lời thấp nhất (dư ${an.avgMondayLeftoverBun}kg bún) · Bấm cột để xem</span>`
          }
        </div>

        <div style="position:relative;height:112px;display:flex;align-items:flex-end;gap:2.5px;border-bottom:1px solid var(--border);padding-top:6px">
          ${an.dailySeries
            .map((b) => {
              const h = b.profit > 0 ? Math.max(8, Math.round((b.profit / maxP) * 102)) : 4;
              const col = b.isForecast
                ? "#FBCFE8"
                : b.dow === 0
                ? "#F59E0B"
                : b.isToday
                ? "#FF4DA6"
                : "#EB228B";
              const ring = ui.selectedBarDay === b.day ? "outline:2px solid #1F1222;" : "";
              return `<button class="bar-btn" data-day="${b.day}" title="Ngày ${b.day}: ${fmtVnd(b.profit)}" style="flex:1;height:${h}px;border-radius:4px 4px 1px 1px;background:${col};${ring}"></button>`;
            })
            .join("")}
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);margin-top:-4px">
          <span>01/${Number(ui.selectedMonth.split("-")[1])}</span>
          <b style="color:var(--pink)">23/${Number(ui.selectedMonth.split("-")[1])}</b>
          <span>${an.dailySeries.length}/${Number(ui.selectedMonth.split("-")[1])}</span>
        </div>
      </div>

      ${
        an.canForecast
          ? `<div style="background:linear-gradient(90deg,#FDE8F3 0%,#FEF3C7 100%);border-radius:18px;padding:12px 14px;display:flex;align-items:center;gap:11px">
              <span style="font-size:24px">📈</span>
              <div>
                <div style="font-size:12.5px;color:#574B5A;font-weight:600">Dự báo lời cả tháng (90 ngày dữ liệu)</div>
                <b style="font-size:18.5px">${fmtMillionRange(an.forecastLow, an.forecastHigh)}</b>
              </div>
            </div>`
          : `<div style="background:linear-gradient(90deg,#FDE8F3 0%,#FEF3C7 100%);border-radius:18px;padding:13px 15px;display:flex;flex-direction:column;gap:7px">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <b style="font-size:14px">⏳ AI đang học thói quen quán bạn</b>
                <span style="font-size:12.5px;font-weight:800;color:var(--pink)">${an.revenueDaysCount} / 14 ngày</span>
              </div>
              <div style="height:7px;border-radius:4px;background:rgba(255,255,255,.75);overflow:hidden"><div style="width:${Math.min(100, Math.round((an.revenueDaysCount / 14) * 100))}%;height:100%;background:var(--pink);border-radius:4px"></div></div>
              <span style="font-size:12.5px;color:#574B5A;line-height:1.4">Ghi đủ 14 ngày để Moni mở khóa <b>Dự báo lời cuối tháng</b> và cảnh báo mối tăng giá (không dự báo ảo khi mới dùng).</span>
            </div>`
      }

      <div class="card" style="padding:14px 15px;display:flex;flex-direction:column;gap:9px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <b style="font-size:15.5px">Tiền đi đâu</b>
          <b class="tabular" style="font-size:14px;color:var(--muted)">${fmtVnd(totalCat)}</b>
        </div>
        <div style="display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px">
          <div style="width:${Math.round((cats.meat / totalCat) * 100)}%;background:#EF4444"></div>
          <div style="width:${Math.round((cats.noodle / totalCat) * 100)}%;background:#F59E0B"></div>
          <div style="width:${Math.round((cats.rent / totalCat) * 100)}%;background:#3B82F6"></div>
          <div style="width:${Math.round((cats.veg / totalCat) * 100)}%;background:#10B981"></div>
          <div style="flex:1;background:#E5E7EB"></div>
        </div>
        <div class="tabular" style="display:flex;flex-direction:column;gap:7px;font-size:14px">
          <div style="display:flex;align-items:center;gap:9px">${momoIcon("meat", 28)}<span style="flex:1;font-weight:600">Thịt &amp; xương</span><span style="font-size:11.5px;font-weight:700;color:var(--red);background:#FEF2F2;padding:2px 6px;border-radius:7px">↑${an.meatPriceChangePct}%</span><b>${fmtNum(cats.meat)}</b></div>
          <div style="display:flex;align-items:center;gap:9px">${momoIcon("noodle", 28)}<span style="flex:1">Bún tươi</span><b>${fmtNum(cats.noodle)}</b></div>
          <div style="display:flex;align-items:center;gap:9px">${momoIcon("rent", 28)}<span style="flex:1">Mặt bằng (chia đều)</span><b>${fmtNum(cats.rent)}</b></div>
          <div style="display:flex;align-items:center;gap:9px">${momoIcon("veg", 28)}<span style="flex:1">Rau &amp; gia vị</span><b>${fmtNum(cats.veg)}</b></div>
          <div style="display:flex;align-items:center;gap:9px">${momoIcon("gas", 28)}<span style="flex:1">Gas (chia đều)</span><b>${fmtNum(cats.gas)}</b></div>
        </div>
      </div>
    </div>
    ${bottomNavHtml("ledger")}
  </div>`;
}

// ============================================================================
// DEBT BOOK (SỔ NỢ 2 CHIỀU + THIỆP QR + LỊCH TRẢ MỐI)
// ============================================================================
function renderDebt() {
  const debts = ui.state.debts;
  const recs = debts.filter((d) => d.direction === "receivable" && !d.paid);
  const pays = debts.filter((d) => d.direction === "payable" && !d.paid);
  const recSum = recs.reduce((s, x) => s + Number(x.amount), 0);
  const paySum = pays.reduce((s, x) => s + Number(x.amount), 0);

  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <div style="flex:1;font-size:21px;font-weight:800">Sổ nợ</div>
      <button id="btn-voice-debt" style="height:36px;padding:0 13px;border-radius:18px;background:var(--pink);color:#fff;display:flex;align-items:center;gap:4px;font-size:13.5px;font-weight:700;box-shadow:0 6px 14px -4px rgba(235,34,139,.4)"><span class="material-symbols-rounded" style="font-size:18px">mic</span>Ghi nợ</button>
    </div>

    <div class="scroll-body" style="gap:11px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px" class="tabular">
        <button data-debttab="receivable" class="card" style="padding:13px;display:flex;flex-direction:column;gap:4px;text-align:left;${ui.debtTab === "receivable" ? "border:2px solid var(--pink);background:#FFF5FA" : ""}">
          <span style="font-size:12.5px;font-weight:700;color:var(--green)">↙ Khách nợ quán</span>
          <b style="font-size:19px">${fmtVnd(recSum)}</b>
          <span style="font-size:12.5px;color:var(--muted)">${recs.length} người quen</span>
        </button>
        <button data-debttab="payable" class="card" style="padding:13px;display:flex;flex-direction:column;gap:4px;text-align:left;${ui.debtTab === "payable" ? "border:2px solid var(--pink);background:#FFF5FA" : ""}">
          <span style="font-size:12.5px;font-weight:700;color:var(--pink)">↗ Quán nợ mối</span>
          <b style="font-size:19px">${fmtVnd(paySum)}</b>
          <span style="font-size:12.5px;color:var(--muted)">${pays.length} mối hàng</span>
        </button>
      </div>

      ${
        ui.debtTab === "receivable"
          ? `<div class="card" style="padding:4px 14px">
              ${
                recs.length === 0
                  ? `<div style="padding:24px;text-align:center;color:var(--muted);font-size:14px">🎉 Tuyệt vời! Không còn ai nợ quán.</div>`
                  : recs
                      .map(
                        (d) => `<div style="display:flex;align-items:center;gap:11px;padding:12px 0;border-bottom:1px solid #F3F4F6">
                        <div style="width:40px;height:40px;border-radius:50%;background:${d.status === "overdue" ? "#FEF2F2" : "#FFF0F7"};color:${d.status === "overdue" ? "var(--red)" : "var(--pink)"};display:flex;align-items:center;justify-content:center;font-weight:800;flex:none">${esc(d.person[0] || "K")}</div>
                        <div style="flex:1;min-width:0">
                          <b style="font-size:15px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.person)}</b>
                          <span style="font-size:12px;font-weight:700;color:${d.status === "overdue" ? "var(--red)" : d.status === "due_today" ? "#B45309" : "var(--muted)"}">${esc(d.dueLabel || "Chưa trả")}</span>
                        </div>
                        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
                          <b class="tabular" style="font-size:15px">${fmtNum(d.amount)}</b>
                          <button class="open-remind-btn" data-id="${d.id}" style="background:var(--pink);color:#fff;font-size:12px;font-weight:700;padding:4px 11px;border-radius:10px">Nhắc QR</button>
                        </div>
                      </div>`
                      )
                      .join("")
              }
            </div>`
          : ""
      }

      <div style="display:flex;flex-direction:column;gap:7px">
        <b style="font-size:15px;padding:0 2px">Lịch trả mối hàng</b>
        <div class="card" style="padding:4px 14px">
          ${
            pays.length === 0
              ? `<div style="padding:20px;text-align:center;color:var(--muted);font-size:14px">Quán đã trả hết nợ mối tuần này!</div>`
              : pays
                  .map(
                    (d) => `<button class="open-supplier-btn" data-id="${d.id}" style="width:100%;display:flex;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid #F3F4F6;text-align:left">
                    ${momoIcon(d.category || "meat", 34)}
                    <div style="flex:1;min-width:0">
                      <b style="font-size:15px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.person)}</b>
                      <span style="font-size:12.5px;color:var(--muted)">${esc(d.dueLabel || "Cuối tuần")}</span>
                    </div>
                    <b class="tabular" style="font-size:15px;color:var(--pink);white-space:nowrap">${fmtNum(d.amount)}đ</b>
                    <span class="material-symbols-rounded" style="font-size:18px;color:#9CA3AF">chevron_right</span>
                  </button>`
                  )
                  .join("")
          }
        </div>
      </div>
    </div>
    ${bottomNavHtml("debt")}
  </div>`;
}

function renderRemindDebt() {
  const d = ui.state.debts.find((x) => x.id === ui.activeDebtId) || ui.state.debts[0];
  const tones = {
    gentle: `${d.person} ơi, tiền ${d.note || "đồ ăn"} là ${fmtVnd(d.amount)}. Chị quét mã giúp quán nhé, cảm ơn chị nhiều! 🌸`,
    friendly: `Chị ơi, em gửi lại mã QR ${fmtVnd(d.amount)} (${d.note || "đơn tuần này"}) để chị quét cho tiện lúc rảnh nhé ❤️`,
    second: `${d.person} ơi, quán sắp kết sổ tuần để trả tiền hàng, chị giúp quán thanh toán ${fmtVnd(d.amount)} qua mã này nhé ạ!`,
  };
  const msg = tones[ui.remindTone] || tones.gentle;

  return `<div class="screen bg-blush">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="debt"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Thiệp nhắc ${esc(d.person.split(" ").slice(0, 2).join(" "))}</div>
      <div style="width:38px"></div>
    </div>

    <div class="scroll-body" style="gap:11px">
      <div style="display:flex;background:#fff;border-radius:14px;padding:3px;box-shadow:0 2px 6px rgba(0,0,0,.04)">
        ${[
          ["gentle", "Nhẹ nhàng"],
          ["friendly", "Thân mật"],
          ["second", "Nhắc lần 2"],
        ]
          .map(
            ([k, lbl]) => `<button class="tone-btn" data-tone="${k}" style="flex:1;padding:8px 0;font-size:13.5px;font-weight:700;border-radius:11px;${ui.remindTone === k ? "background:var(--pink);color:#fff" : "color:var(--muted)"}">${lbl}</button>`
          )
          .join("")}
      </div>

      <div class="card" style="border-radius:24px;overflow:hidden;border:1px solid #FBCFE8">
        <div style="background:linear-gradient(135deg,#EB228B,#F45CA8);color:#fff;padding:13px 16px;display:flex;align-items:center;gap:10px">
          <div style="border:2px solid rgba(255,255,255,.55);border-radius:11px;overflow:hidden">${shopAvatarSvg(34)}</div>
          <div><b style="font-size:15px">${esc(ui.state.shop.name)}</b><div style="font-size:12px;color:#FCE7F3">${esc(ui.state.shop.location)}</div></div>
        </div>
        <div style="padding:15px 16px;display:flex;flex-direction:column;gap:11px;align-items:center">
          <span style="font-size:14.5px;line-height:1.5;text-align:center">${esc(msg)}</span>
          <div style="padding:8px;border-radius:18px;border:1.5px dashed #F472B6;background:#FFF5FA">${qrSvg(148, d.amount)}</div>
          <span style="font-size:12.5px;font-weight:700;color:var(--muted)">Quét mã tự điền sẵn ${fmtVnd(d.amount)}</span>
        </div>
      </div>

      <button class="btn-soft" id="btn-mark-debt-paid" data-id="${d.id}">✓ Khách đã trả tiền (Gạch nợ)</button>
    </div>

    <div style="flex:none;padding:10px 16px 24px;display:flex;gap:10px">
      <button class="btn-secondary" style="flex:1" id="btn-copy-remind" data-msg="${esc(msg)}">Chép tin</button>
      <button class="btn-primary" style="flex:1.8" id="btn-share-zalo" data-msg="${esc(msg)}"><span class="material-symbols-rounded" style="font-size:19px">ios_share</span>Gửi qua Zalo</button>
    </div>
  </div>`;
}

function renderSupplierPay() {
  const d = ui.state.debts.find((x) => x.id === ui.activeDebtId) || ui.state.debts.find((x) => x.direction === "payable");
  if (!d) return renderDebt();
  const streak = d.momoStreak || [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1];
  const onTime = streak.filter(Boolean).length;

  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="debt"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">${esc(d.person)}</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:11px">
      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:9px">
        <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:13.5px;color:var(--muted);font-weight:600">Cần trả ${esc(d.dueLabel)}</span><b class="tabular" style="font-size:19px">${fmtVnd(d.amount)}</b></div>
        <div style="height:12px;border-radius:6px;background:#FEE2E2;overflow:hidden"><div style="width:70%;height:100%;background:#10B981;border-radius:6px"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:13.5px"><span style="color:var(--green);font-weight:700">Dự kiến có 2,1 triệu</span><span style="color:var(--rose);font-weight:800">Thiếu ~900k</span></div>
        <span style="font-size:13.5px;color:#4B5563;line-height:1.45">Moni tính từ tiền lời 4 ngày tới và 680k chị Hoa sắp trả.</span>
      </div>

      <div class="card" style="padding:4px 14px">
        <button data-nav="debt" style="width:100%;display:flex;align-items:center;gap:11px;padding:11px 0;border-bottom:1px solid #F3F4F6;text-align:left">${momoIcon("debt_book", 34)}<span style="flex:1;font-size:14.5px;font-weight:600">Nhắc chị Hoa trả 680k trước</span><span class="material-symbols-rounded" style="color:#9CA3AF">chevron_right</span></button>
        <button id="btn-ask-delay" style="width:100%;display:flex;align-items:center;gap:11px;padding:11px 0;text-align:left">${momoIcon("vietqr_bank", 34)}<span style="flex:1;font-size:14.5px;font-weight:600">Soạn tin xin dời sang thứ Hai</span><span class="material-symbols-rounded" style="color:#9CA3AF">chevron_right</span></button>
      </div>

      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:10px;border:1.5px solid #FDE68A;background:linear-gradient(135deg,#FFFFFF,#FFFBEB)">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div style="display:flex;align-items:center;gap:8px">${momoIcon("vay_nhanh", 34)}<span style="font:700 12px monospace;color:#B45309">ỨNG TIỀN TRẢ MỐI</span></div>
          <span style="font-size:11px;font-weight:700;color:var(--pink);background:#FCE7F3;padding:2px 8px;border-radius:8px">Lộ trình</span>
        </div>
        <b style="font-size:16.5px;line-height:1.35">Ứng 900.000đ, MoMo trả thẳng cho mối hàng</b>
        <div style="display:flex;gap:4px">${streak.map((ok) => `<div style="flex:1;height:15px;border-radius:4px;background:${ok ? "#10B981" : "#E5E7EB"}"></div>`).join("")}</div>
        <span style="font-size:13px;color:#4B5563">★ Trả mối đúng hạn qua MoMo <b>${onTime}/12 tuần</b> gần nhất</span>
      </div>
    </div>
    <div style="flex:none;padding:10px 16px 24px">
      <button class="btn-primary" id="btn-pay-supplier-now" data-id="${d.id}">Trả ngay qua MoMo (${fmtVnd(d.amount)})</button>
    </div>
  </div>`;
}

// ============================================================================
// ASK MONI (RAG LUẬT THUẾ 2026 + SỔ THẬT)
// ============================================================================
function renderAsk() {
  const chips = [
    "Năm nay quán có phải đóng thuế không?",
    "Mối nào đang lên giá?",
    "Món nào tốn tiền nhất tháng này?",
    "Tháng này lời hơn tháng trước không?",
  ];
  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div style="height:56px;flex:none;display:flex;align-items:center;gap:10px;padding:0 14px;background:#fff;border-bottom:1px solid var(--border)">
      <button data-nav="home"><span class="material-symbols-rounded" style="font-size:21px">arrow_back_ios_new</span></button>
      ${moniSvg(34, "happy")}
      <div style="flex:1"><b style="font-size:16px">Hỏi Moni Kinh Doanh</b><div style="font-size:12.5px;color:var(--muted)">Từ sổ của cô &amp; kho luật thuế 2026</div></div>
    </div>

    <div class="scroll-body" id="ask-chat-scroll" style="gap:9px;padding-bottom:10px">
      ${ui.askMessages
        .map((m) => {
          if (m.role === "user") return `<div class="bubble-user">${esc(m.text)}</div>`;
          return `<div class="bubble-bot" style="display:flex;flex-direction:column;gap:8px">
            <div>${esc(m.text)}</div>
            ${
              m.citation
                ? `<div style="border-left:3.5px solid var(--pink);background:#FFF0F7;border-radius:0 11px 11px 0;padding:9px 11px;display:flex;flex-direction:column;gap:4px">
                    <span style="font-size:13px;line-height:1.45;color:#374151">${esc(m.citation)}</span>
                    <span style="font-size:11.5px;color:var(--pink);font-weight:700">${esc(m.citationSource || "Nguồn: Kho luật thuế 2026")}</span>
                  </div>`
                : ""
            }
            ${
              m.cta
                ? `<div><button data-nav="${esc(m.cta.target)}" style="display:inline-flex;align-items:center;gap:5px;background:var(--pink-tint);color:var(--pink);border-radius:11px;padding:7px 12px;font-size:13.5px;font-weight:700">${esc(m.cta.label)} →</button></div>`
                : ""
            }
          </div>`;
        })
        .join("")}
      ${ui.askBusy ? `<div class="bubble-bot" style="display:flex;align-items:center;gap:8px"><span class="spinner pink"></span>Moni đang tra sổ &amp; luật…</div>` : ""}
    </div>

    <div class="chip-row" style="padding:6px 14px">
      ${chips.map((c) => `<button class="chip ask-chip" data-text="${esc(c)}">${esc(c)}</button>`).join("")}
    </div>

    <form id="ask-chat-form" style="flex:none;display:flex;align-items:center;gap:8px;padding:8px 14px 22px;background:#fff;border-top:1px solid var(--border)">
      <input id="ask-chat-input" class="field-input" style="border-radius:22px;padding:10px 15px" placeholder="Hỏi về lời lỗ, mối hàng, thuế 2026…" autocomplete="off" />
      <button type="submit" style="width:46px;height:46px;border-radius:50%;background:var(--pink);color:#fff;display:flex;align-items:center;justify-content:center;flex:none"><span class="material-symbols-rounded" style="font-size:22px">send</span></button>
    </form>
  </div>`;
}

// ============================================================================
// TOOLS HUB + EXPORT EXCEL + SCAM SHIELD + JARS + TAX SHIELD + SETTINGS
// ============================================================================
function renderTools() {
  const items = [
    { nav: "export", icon: "s1a_ledger", title: "Xuất sổ Excel & Mẫu S1a-HKD", sub: "Tải file .xlsx 3 sheet thật, chuẩn TT 152/2025", badge: "S1a" },
    { nav: "scam", icon: "scam_shield", title: "Kiểm tra tin nhắn lừa đảo thuế", sub: "AI gạch đỏ dấu hiệu giả mạo + đối chiếu ngưỡng 1 tỷ", badge: "Mới" },
    { nav: "tax_shield", icon: "lock", title: "Tách tiền cá nhân (Chống thuế oan)", sub: "Lưu bằng chứng giải trình tiền người nhà gửi, tiền vay", badge: "" },
    { nav: "jars", icon: "tui_than_tai", title: "Hũ Túi Thần Tài & Ứng vốn mối", sub: "Tự cất tiền mặt bằng sinh lời +4%/năm & xoay vốn", badge: "Lộ trình" },
    { nav: "ask", icon: "ask_moni", title: "Hỏi Moni (Sổ sách & Luật 2026)", sub: "Trả lời tức thì từ dữ liệu thật của quán", badge: "" },
    { nav: "settings", icon: "vietqr_bank", title: "Cài đặt AI Key & Reset dữ liệu", sub: ui.aiStatus.connected ? `Live: ${ui.aiStatus.provider}` : "Gắn Gemini API Key hoặc reset dữ liệu mẫu", badge: "" },
  ];

  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <div style="flex:1;font-size:21px;font-weight:800">Công cụ</div>
      <span style="font-size:12px;font-weight:700;color:${ui.aiStatus.connected ? "var(--green)" : "#B45309"};background:${ui.aiStatus.connected ? "var(--green-soft)" : "#FEF3C7"};padding:4px 9px;border-radius:10px">${ui.aiStatus.connected ? "● AI Live" : "● Chế độ nhanh"}</span>
    </div>
    <div class="scroll-body" style="gap:10px">
      ${items
        .map(
          (it) => `<button data-nav="${it.nav}" class="card" style="padding:13px 14px;display:flex;align-items:center;gap:12px;text-align:left">
          ${momoIcon(it.icon, 42)}
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;gap:6px">
              <b style="font-size:15px">${it.title}</b>
              ${it.badge ? `<span style="font-size:10px;font-weight:800;color:var(--pink);background:#FCE7F3;padding:2px 6px;border-radius:7px">${it.badge}</span>` : ""}
            </div>
            <div style="font-size:12.5px;color:var(--muted);margin-top:2px;line-height:1.35">${esc(it.sub)}</div>
          </div>
          <span class="material-symbols-rounded" style="color:#9CA3AF">chevron_right</span>
        </button>`
        )
        .join("")}
    </div>
    ${bottomNavHtml("tools")}
  </div>`;
}

function renderExport() {
  const curM = ui.state.shop.today.slice(0, 7);
  const exportMonths = ui.state.isDemoProfile
    ? [["2026-09", "Tháng 9"], ["2026-10", "Tháng 10"], ["2026-11", "Tháng 11"]]
    : [[curM, `Tháng ${Number(curM.split("-")[1])}`]];
  const m = exportMonths.some(([k]) => k === ui.exportMonth) ? ui.exportMonth : curM;
  const revs = ui.state.revenues.filter((r) => r.date.startsWith(m));
  const totalRev = revs.reduce((s, x) => s + Number(x.amount), 0);
  const mNum = Number(m.split("-")[1]);

  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="tools"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Xuất sổ Excel &amp; S1a</div>
      <div style="width:38px"></div>
    </div>

    <div class="scroll-body" style="gap:11px">
      <div style="display:flex;gap:8px">
        ${exportMonths
          .map(
            ([k, lbl]) => `<button class="exp-month-btn" data-month="${k}" style="flex:1;padding:10px 0;border-radius:13px;font-size:14px;font-weight:700;${m === k ? "background:#FFF0F7;border:2px solid var(--pink);color:var(--pink)" : "background:#fff;border:1.5px solid var(--border);color:var(--muted)"}">${lbl}</button>`
          )
          .join("")}
      </div>

      <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          ${momoIcon("s1a_ledger", 40)}
          <div><b style="font-size:14.5px">MoniKinhDoanh_QuanBunCoLan_T${mNum}.xlsx</b><div style="font-size:12.5px;color:var(--muted)">File Excel thật · ${revs.length} ngày doanh thu</div></div>
        </div>
        <div class="tabular" style="border:1px solid var(--border);border-radius:12px;overflow:hidden;font-size:12.5px">
          <div style="background:#ECFDF5;color:#065F46;padding:8px;font-weight:800;text-align:center">SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ<br><span style="font-weight:600;color:var(--green)">Mẫu số S1a-HKD (TT 152/2025)</span></div>
          <div style="display:grid;grid-template-columns:54px 1fr 88px;border-top:1px solid var(--border);font-weight:700;background:#FAFAFC"><span style="padding:6px 8px">Ngày</span><span style="padding:6px 8px;border-left:1px solid var(--border)">Diễn giải</span><span style="padding:6px 8px;border-left:1px solid var(--border);text-align:right">Số tiền</span></div>
          ${revs
            .slice(0, 3)
            .map(
              (r) => `<div style="display:grid;grid-template-columns:54px 1fr 88px;border-top:1px solid #F3F4F6"><span style="padding:6px 8px">${r.date.slice(8, 10)}/${r.date.slice(5, 7)}</span><span style="padding:6px 8px;border-left:1px solid #F3F4F6">${esc(r.note || "Bán bún")}</span><span style="padding:6px 8px;border-left:1px solid #F3F4F6;text-align:right">${fmtNum(r.amount)}</span></div>`
            )
            .join("")}
          <div style="display:grid;grid-template-columns:54px 1fr 88px;border-top:1px solid var(--border);font-weight:800;background:#FAFAFC"><span style="padding:7px 8px"></span><span style="padding:7px 8px;border-left:1px solid var(--border)">Tổng cộng (${revs.length} ngày)</span><span style="padding:7px 8px;border-left:1px solid var(--border);text-align:right;color:var(--pink)">${fmtNum(totalRev)}</span></div>
        </div>
      </div>

      <div class="card" style="padding:4px 14px">
        ${[
          ["exportS1a", "Sổ doanh thu S1a-HKD", ui.exportS1a],
          ["exportExpenses", "Chi phí từng khoản (có chia đều)", ui.exportExpenses],
          ["exportSummary", "Tổng hợp lời lỗ tháng", ui.exportSummary],
        ]
          .map(
            ([k, lbl, val]) => `<button class="exp-check-btn" data-key="${k}" style="width:100%;display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid #F3F4F6;text-align:left">
            <span class="material-symbols-rounded" style="font-size:23px;color:${val ? "var(--pink)" : "#D1D5DB"};font-variation-settings:'FILL' ${val ? 1 : 0}">${val ? "check_box" : "check_box_outline_blank"}</span>
            <span style="font-size:14.5px;font-weight:600">${lbl}</span>
          </button>`
          )
          .join("")}
      </div>
    </div>

    <div style="flex:none;padding:10px 16px 24px;display:flex;flex-direction:column;gap:8px;background:#fff;border-top:1px solid var(--border)">
      <div style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);justify-content:center"><span class="material-symbols-rounded" style="font-size:16px">lock</span>Chỉ tải về máy cô. Moni không tự nộp cho ai.</div>
      <button class="btn-primary" id="btn-download-xlsx" ${ui.exportBusy ? "disabled" : ""}>
        ${ui.exportBusy ? `<span class="spinner"></span>Đang tạo file Excel…` : `<span class="material-symbols-rounded" style="font-size:20px">download</span>Tải file Excel (.xlsx)`}
      </button>
    </div>
  </div>`;
}

function renderScam() {
  const res = ui.scamResult;
  const samples = [
    ["Giả Cục Thuế 2026", "CUC THUE thong bao: Ho kinh doanh cua ba chua cap nhat ma so thue 2026. Vui long bam thue-gov-vn.top va cung cap CCCD, ma OTP trong 24h de tranh bi phat."],
    ["Dọa khóa tài khoản", "Ngan hang thong bao tai khoan kinh doanh bi tam khoa. Truy cap bank-verify-vn.xyz nhap mat khau va ma OTP trong 24 gio."],
    ["Tin nhắn bình thường", "Cô Lan ơi mai sáng giao 10 ký bún lúc 5h30 như mọi hôm nhé, cảm ơn cô!"],
  ];

  // Highlight suspicious phrases inside message text
  let highlighted = esc(ui.scamInput);
  if (res && Array.isArray(res.suspiciousPhrases)) {
    res.suspiciousPhrases.forEach((p) => {
      if (!p) return;
      const safeP = esc(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      highlighted = highlighted.replace(
        new RegExp(safeP, "gi"),
        (m) => `<span style="background:#FEE2E2;color:#B91C1C;padding:1px 4px;border-radius:4px;font-weight:700">${m}</span>`
      );
    });
  }

  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="tools"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Kiểm tra tin nhắn lạ</div>
      <div style="width:38px"></div>
    </div>

    <div class="scroll-body" style="gap:11px">
      <div class="chip-row">
        ${samples.map(([lbl, txt]) => `<button class="chip scam-sample-btn" data-text="${esc(txt)}">${lbl}</button>`).join("")}
      </div>

      <div class="card" style="padding:13px;display:flex;flex-direction:column;gap:8px">
        <span style="font-size:12px;font-weight:700;color:var(--muted)">DÁN TIN NHẮN SMS / ZALO CẦN KIỂM TRA</span>
        <textarea id="scam-textarea" rows="3" class="field-input" style="font-size:14px;line-height:1.5;resize:none">${esc(ui.scamInput)}</textarea>
        <button class="btn-primary" id="btn-run-scam" style="height:44px;font-size:15px" ${ui.scamBusy ? "disabled" : ""}>
          ${ui.scamBusy ? `<span class="spinner"></span>AI đang soi dấu hiệu…` : "Kiểm tra ngay bằng AI"}
        </button>
      </div>

      ${
        res
          ? `<div class="card" style="padding:13px;font-size:13.5px;line-height:1.6">
              <div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:5px">CỤM TỪ ĐÁNG NGỜ ĐƯỢC AI TÔ ĐỎ</div>
              <div>${highlighted}</div>
            </div>
            <div class="card" style="overflow:hidden;border:1.5px solid ${res.riskLevel === "high" ? "#FECACA" : res.riskLevel === "medium" ? "#FDE68A" : "#A7F3D0"}">
              <div style="background:${res.riskLevel === "high" ? "linear-gradient(135deg,#EF4444,#DC2626)" : res.riskLevel === "medium" ? "#D97706" : "#059669"};color:#fff;padding:13px 15px;display:flex;align-items:center;gap:10px">
                <span class="material-symbols-rounded" style="font-size:32px;font-variation-settings:'FILL' 1">${res.riskLevel === "high" ? "gpp_bad" : res.riskLevel === "medium" ? "warning" : "verified_user"}</span>
                <div style="flex:1"><b style="font-size:18px">${esc(res.riskLabel)}</b><div style="font-size:12.5px;opacity:.92">${esc(res.headline)}</div></div>
              </div>
              <div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px">
                ${(res.reasons || [])
                  .map(
                    (r, i) => `<div style="display:flex;gap:8px;font-size:13.5px;line-height:1.45"><span style="width:19px;height:19px;border-radius:50%;background:#FEE2E2;color:var(--red);font-weight:800;font-size:11.5px;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</span><span>${esc(r)}</span></div>`
                  )
                  .join("")}
              </div>
            </div>
            <div class="card" style="padding:12px 14px;background:#ECFDF5;border:1px solid #A7F3D0;display:flex;flex-direction:column;gap:6px">
              <b style="font-size:14px;color:#065F46">Cô nên làm</b>
              ${(res.advice || []).map((a) => `<div style="font-size:13.5px;color:#047857;line-height:1.4">✓ ${esc(a)}</div>`).join("")}
            </div>`
          : ""
      }
    </div>
  </div>`;
}

function renderJars() {
  const s = ui.state.settings;
  const pRent = Math.min(100, Math.round((s.rentJarBalance / s.rentJarTarget) * 100));
  const pStock = Math.min(100, Math.round((s.stockJarBalance / s.stockJarTarget) * 100));

  return `<div class="screen bg-blush">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="tools"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Hũ Túi Thần Tài &amp; Xoay vốn</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:11px">
      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:11px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div style="display:flex;align-items:center;gap:8px">${momoIcon("tui_than_tai", 34)}<b style="font-size:15.5px">Hũ giữ tiền kinh doanh</b></div>
          <span style="font-size:12px;font-weight:700;color:var(--green);background:var(--green-soft);padding:3px 8px;border-radius:9px">+4%/năm</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div style="position:relative;border-radius:18px;background:#FFF5FA;border:1.5px solid #FBCFE8;padding:12px;display:flex;flex-direction:column;gap:6px;overflow:hidden;height:132px">
            <div style="position:absolute;left:0;right:0;bottom:0;height:${pRent}%;background:linear-gradient(180deg,rgba(235,34,139,.24),rgba(235,34,139,.14));border-top:2px solid rgba(235,34,139,.45);transition:height .35s"></div>
            <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center">${momoIcon("rent", 28)}<b style="font-size:14px;color:var(--pink)">${pRent}%</b></div>
            <b style="position:relative;z-index:1;font-size:14.5px;margin-top:auto">Hũ Mặt Bằng</b>
            <span class="tabular" style="position:relative;z-index:1;font-size:12.5px;font-weight:700;color:var(--pink)">${(s.rentJarBalance / 1e6).toFixed(1).replace(".", ",")} / ${s.rentJarTarget / 1e6} triệu</span>
          </div>
          <div style="position:relative;border-radius:18px;background:#FFF5FA;border:1.5px solid #FBCFE8;padding:12px;display:flex;flex-direction:column;gap:6px;overflow:hidden;height:132px">
            <div style="position:absolute;left:0;right:0;bottom:0;height:${pStock}%;background:linear-gradient(180deg,rgba(235,34,139,.24),rgba(235,34,139,.14));border-top:2px solid rgba(235,34,139,.45);transition:height .35s"></div>
            <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center">${momoIcon("meat", 28)}<b style="font-size:14px;color:var(--pink)">${pStock}%</b></div>
            <b style="position:relative;z-index:1;font-size:14.5px;margin-top:auto">Hũ Nhập Hàng</b>
            <span class="tabular" style="position:relative;z-index:1;font-size:12.5px;font-weight:700;color:var(--pink)">${(s.stockJarBalance / 1e6).toFixed(1).replace(".", ",")} / ${s.stockJarTarget / 1e6} triệu</span>
          </div>
        </div>
        <button class="btn-soft" id="btn-topup-rent-jar">+ Cất thử 200.000đ vào Hũ Mặt Bằng</button>
      </div>

      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:10px;border:1.5px solid #FDE68A;background:linear-gradient(135deg,#FFFFFF,#FFFBEB)">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div style="display:flex;align-items:center;gap:8px">${momoIcon("vay_nhanh", 36)}<b style="font-size:15.5px">Ứng vốn trả mối sỉ</b></div>
          <span style="font-size:11px;font-weight:700;color:#B45309;background:#FEF3C7;padding:3px 8px;border-radius:8px">Lộ trình GĐ 2</span>
        </div>
        <span style="font-size:13.5px;color:#4B5563;line-height:1.45">Dựa trên <b>lời thật ~21 triệu/tháng</b> và lịch sử trả mối đúng hạn <b>11/12 tuần</b> qua MoMo, đối tác tài chính đề xuất hạn mức dự phòng nhập hàng mùa Tết:</span>
        <div style="display:flex;justify-content:space-between;align-items:center;background:#fff;border:1.5px dashed #F59E0B;border-radius:13px;padding:10px 14px">
          <span style="font-size:13.5px;font-weight:600;color:var(--muted)">Hạn mức ước tính</span>
          <b style="font-size:18px;color:var(--pink)">30.000.000đ</b>
        </div>
      </div>
    </div>
  </div>`;
}

function renderTaxShield() {
  const txs = ui.state.personalTxs || [];
  const excludedSum = txs.filter((t) => t.excluded).reduce((s, t) => s + Number(t.amount), 0);
  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="tools"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Tách tiền cá nhân</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:11px">
      <div class="card" style="padding:14px;background:linear-gradient(90deg,#ECFDF5,#FFF0F7);display:flex;justify-content:space-between;align-items:center">
        <div>
          <span style="font-size:12.5px;color:#4B5563;font-weight:600">Đã tách khỏi doanh thu tính thuế</span>
          <div class="tabular" style="font-size:24px;font-weight:800;color:var(--green)">${fmtVnd(excludedSum)}</div>
        </div>
        ${momoIcon("lock", 42)}
      </div>

      <div style="font-size:13.5px;color:#4B5563;line-height:1.45;padding:0 2px">Moni phát hiện các khoản chuyển tiền <b>lệch giờ mở quán &amp; lệch giá bán bún (35k–50k)</b>. Cô bấm xác nhận để lưu hồ sơ giải trình, tránh bị tính thuế oan:</div>

      ${txs
        .map(
          (t) => `<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:9px;border-left:4px solid ${t.excluded ? "var(--green)" : "#F59E0B"}">
          <div style="display:flex;justify-content:space-between;align-items:baseline">
            <div><b style="font-size:15px">${esc(t.sender)}</b><div style="font-size:12.5px;color:var(--muted)">${esc(t.date)} · ${esc(t.time)} · ND: "${esc(t.note)}"</div></div>
            <b class="tabular" style="font-size:16px;color:var(--pink)">+${fmtVnd(t.amount)}</b>
          </div>
          ${
            t.excluded
              ? `<div style="background:var(--green-soft);color:#065F46;padding:8px 11px;border-radius:10px;font-size:13px;font-weight:700">✓ Đã loại khỏi doanh thu · Lý do: ${esc(t.reason)}</div>`
              : `<div style="display:flex;gap:7px;flex-wrap:wrap">
                  <button class="exclude-tx-btn" data-id="${t.id}" data-reason="Tiền người nhà gửi" style="background:var(--pink);color:#fff;padding:7px 12px;border-radius:11px;font-size:13px;font-weight:700">Tiền người nhà gửi</button>
                  <button class="exclude-tx-btn" data-id="${t.id}" data-reason="Tiền vay / trả nợ" style="background:#FFF0F7;color:var(--pink);padding:7px 12px;border-radius:11px;font-size:13px;font-weight:700">Tiền vay / hụi</button>
                </div>`
          }
        </div>`
        )
        .join("")}
    </div>
  </div>`;
}

function renderSettings() {
  const savedKey = getSavedApiKey();
  return `<div class="screen bg-page">
    ${statusBarHtml("9:41")}
    <div class="topbar">
      <button class="back-btn" data-nav="tools"><span class="material-symbols-rounded" style="font-size:19px">arrow_back_ios_new</span></button>
      <div style="flex:1;text-align:center;font-size:17px;font-weight:800">Cài đặt AI &amp; Demo</div>
      <div style="width:38px"></div>
    </div>
    <div class="scroll-body" style="gap:12px">
      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:9px">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <b style="font-size:15.5px">Trạng thái AI Engine</b>
          <span style="font-size:12px;font-weight:700;color:${ui.aiStatus.connected ? "var(--green)" : "#B45309"};background:${ui.aiStatus.connected ? "var(--green-soft)" : "#FEF3C7"};padding:3px 9px;border-radius:9px">${ui.aiStatus.connected ? "● AI Live" : "Chế độ nhanh"}</span>
        </div>
        <div style="font-size:13.5px;color:#4B5563">${esc(ui.aiStatus.provider)}</div>
        ${
          ui.aiStatus.connected && !savedKey
            ? `<div style="background:var(--green-soft);color:#065F46;padding:9px 12px;border-radius:12px;font-size:13px;line-height:1.45">✓ AI đã được cấu hình bảo mật sẵn trên server. Bạn có thể dùng thử ngay mọi tính năng (chụp hóa đơn, giọng nói, hỏi Moni, chống lừa đảo).</div>
               <details style="font-size:13px;color:var(--muted)">
                 <summary style="cursor:pointer;font-weight:600">Tùy chọn nâng cao (dùng API Key riêng)</summary>
                 <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
                   <input id="settings-api-key" type="password" class="field-input" value="${esc(savedKey)}" placeholder="Dán Gemini API Key (AIza...)" />
                   <button class="btn-primary" id="btn-save-api-key" style="height:42px;font-size:14px">Lưu &amp; Kiểm tra</button>
                 </div>
               </details>`
            : `<div style="font-size:12.5px;color:var(--muted);line-height:1.45">Khi deploy lên Vercel, chỉ cần gắn biến môi trường <code>GEMINI_API_KEY</code> trên server (hoặc dán key tạm ngay bên dưới để test trực tiếp):</div>
               <input id="settings-api-key" type="password" class="field-input" value="${esc(savedKey)}" placeholder="Dán Gemini API Key (AIza...) nếu muốn bật ngay" />
               <button class="btn-primary" id="btn-save-api-key" style="height:44px;font-size:14.5px">Lưu &amp; Kiểm tra kết nối AI</button>`
        }
      </div>

      <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="font-size:15.5px">Hồ sơ quán đang dùng</b>
          <span style="font-size:11.5px;font-weight:700;color:var(--pink);background:#FFF0F7;padding:3px 8px;border-radius:8px">${ui.state.isDemoProfile ? "Quán mẫu 90 ngày" : "Quán mới của bạn"}</span>
        </div>
        <div style="font-size:14px;font-weight:700">${esc(ui.state.shop.name)} · <span style="font-weight:500;color:var(--muted)">${esc(ui.state.shop.owner)}</span></div>
        <div style="display:flex;gap:8px">
          <button class="btn-soft" data-nav="create_shop" style="flex:1">✨ Tạo quán mới</button>
          <button class="btn-secondary" id="btn-reset-data" style="flex:1;height:42px;font-size:13.5px;border-radius:13px">Quán mẫu Cô Lan</button>
        </div>
      </div>
    </div>
  </div>`;
}

// ============================================================================
// MAIN RENDER & EVENT WIRING
// ============================================================================
function render() {
  const root = document.getElementById("app");
  if (!root || !ui.state || !ui.analytics) return;

  const screens = {
    login: renderLogin,
    create_shop: renderCreateShop,
    welcome: renderWelcome,
    privacy: renderPrivacy,
    home: renderHome,
    voice: renderVoice,
    confirm_expense: renderConfirmExpense,
    confirm_debt: renderConfirmDebt,
    scan: renderScan,
    vietqr: renderVietQR,
    close_book: renderCloseBook,
    ledger: renderLedger,
    debt: renderDebt,
    remind_debt: renderRemindDebt,
    supplier_pay: renderSupplierPay,
    ask: renderAsk,
    tools: renderTools,
    export: renderExport,
    scam: renderScam,
    jars: renderJars,
    tax_shield: renderTaxShield,
    settings: renderSettings,
  };

  root.innerHTML = (screens[ui.screen] || renderHome)();
  bindEvents();

  // Auto-scroll chats to bottom
  const cs = document.getElementById("close-chat-scroll");
  if (cs) cs.scrollTop = cs.scrollHeight;
  const as = document.getElementById("ask-chat-scroll");
  if (as) as.scrollTop = as.scrollHeight;
}

function bindEvents() {
  // Navigation links
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => goto(el.dataset.nav));
  });

  // Toggles
  document.querySelectorAll("[data-toggle]").forEach((el) => {
    el.addEventListener("click", async () => {
      const key = el.dataset.toggle;
      ui.state.settings[key] = !ui.state.settings[key];
      saveLocalState(ui.state);
      render();
    });
  });

  // Login / Create Shop / Onboarding
  document.getElementById("btn-go-create-shop")?.addEventListener("click", () => goto("create_shop"));
  document.querySelectorAll(".ind-pick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.newShopIndustry = btn.dataset.ind;
      render();
    });
  });
  document.getElementById("new-shop-name")?.addEventListener("input", (e) => { ui.newShopName = e.target.value; });
  document.getElementById("new-shop-owner")?.addEventListener("input", (e) => { ui.newShopOwner = e.target.value; });
  document.getElementById("new-shop-loc")?.addEventListener("input", (e) => { ui.newShopLocation = e.target.value; });
  document.querySelectorAll(".rent-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.newShopRent = Number(btn.dataset.rent);
      render();
    });
  });
  document.getElementById("btn-submit-new-shop")?.addEventListener("click", async () => {
    const preset = INDUSTRY_PRESETS[ui.newShopIndustry] || INDUSTRY_PRESETS.cafe;
    const shopName = (ui.newShopName || "").trim() || preset.sampleShop;
    const ownerName = (ui.newShopOwner || "").trim() || preset.sampleOwner;
    const location = (ui.newShopLocation || "").trim() || "TP. Hồ Chí Minh";
    ui.creatingShop = true;
    render();
    try {
      const res = await apiCreateShop({
        shopName,
        ownerName,
        industry: ui.newShopIndustry,
        location,
        monthlyRent: ui.newShopRent,
      });
      if (!res || !res.state) throw new Error(res?.error || "Invalid response");
      ui.state = res.state;
      ui.analytics = res.analytics;
      ui.selectedMonth = ui.state.shop.today.slice(0, 7);
      ui.exportMonth = ui.selectedMonth;
      ui.closeMessages = [];
      ui.closeDone = false;
      ui.jarDepositedToday = false;
      ui.askMessages = [
        {
          role: "assistant",
          text: `Chào ${ownerName}! Chúc mừng ${shopName} bắt đầu dùng Moni Kinh Doanh. Hãy hỏi Moni về cách ghi chi phí, chia đều tiền mặt bằng hay luật thuế 2026 nhé!`,
        },
      ];
      saveLocalState(ui.state);
      setOnboarded();
      showToast(`🎉 Đã tạo ${shopName}! Bắt đầu ngày đầu tiên thôi.`);
      goto("home");
    } catch {
      showToast("Không tạo được quán mới, vui lòng thử lại.");
    } finally {
      ui.creatingShop = false;
      render();
    }
  });

  document.getElementById("btn-login-start")?.addEventListener("click", async () => {
    if (!ui.state?.isDemoProfile) {
      await resetDemoData();
      return;
    }
    setOnboarded();
    goto("home");
    showToast("Chào cô Lan đến với Moni Kinh Doanh!");
  });
  document.getElementById("btn-login-tour")?.addEventListener("click", () => goto("welcome"));
  document.getElementById("btn-finish-onboard")?.addEventListener("click", () => {
    setOnboarded();
    goto("home");
  });

  // Home tabs & modals
  document.querySelectorAll("[data-hometab]").forEach((el) => {
    el.addEventListener("click", () => {
      ui.homeTab = el.dataset.hometab;
      render();
    });
  });
  document.getElementById("btn-bell-insight")?.addEventListener("click", () => {
    ui.showInsightModal = true;
    render();
  });
  document.getElementById("btn-open-insight")?.addEventListener("click", () => {
    ui.showInsightModal = true;
    render();
  });
  document.getElementById("btn-close-insight")?.addEventListener("click", () => {
    ui.showInsightModal = false;
    render();
  });
  document.getElementById("btn-insight-skip")?.addEventListener("click", () => {
    ui.showInsightModal = false;
    render();
  });
  document.getElementById("btn-insight-accept")?.addEventListener("click", () => {
    ui.showInsightModal = false;
    showToast("Moni sẽ nhắc cô lấy bớt 3kg bún sáng Thứ Hai tới!");
    render();
  });
  document.getElementById("btn-open-today-exp")?.addEventListener("click", () => {
    ui.showTodayExpensesModal = true;
    render();
  });
  document.getElementById("btn-close-today")?.addEventListener("click", () => {
    ui.showTodayExpensesModal = false;
    render();
  });

  // Voice Screen
  const vInput = document.getElementById("voice-input");
  vInput?.addEventListener("input", (e) => {
    ui.voiceText = e.target.value;
  });
  document.querySelectorAll(".sample-voice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.voiceText = btn.dataset.sample;
      runVoiceParse(ui.voiceText, null, null);
    });
  });
  document.getElementById("btn-parse-voice")?.addEventListener("click", () => {
    const txt = (document.getElementById("voice-input")?.value || ui.voiceText || "").trim();
    if (!txt) return showToast("Cô nhập câu hoặc bấm chọn câu mẫu nhé!");
    ui.voiceText = txt;
    runVoiceParse(txt, null, null);
  });
  document.getElementById("btn-mic-toggle")?.addEventListener("click", toggleMicrophone);

  // Confirm Expense
  document.querySelectorAll(".clarify-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      const opt = btn.dataset.opt;
      const item = ui.pendingExpenses[idx];
      if (!item) return;
      if (opt !== "Bỏ qua") {
        const m = opt.match(/\d+/);
        if (m) item.qty = Number(m[0]);
      }
      item.confidence = 0.99;
      item.clarifyQuestion = null;
      render();
    });
  });
  document.querySelectorAll(".spread-dec").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = ui.pendingExpenses[Number(btn.dataset.idx)];
      if (item && item.spreadDays > 1) {
        item.spreadDays -= 1;
        render();
      }
    });
  });
  document.querySelectorAll(".spread-inc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = ui.pendingExpenses[Number(btn.dataset.idx)];
      if (item && item.spreadDays < 60) {
        item.spreadDays += 1;
        render();
      }
    });
  });
  document.getElementById("btn-save-expenses")?.addEventListener("click", async () => {
    const today = ui.state.shop.today;
    ui.pendingExpenses.forEach((e, i) => {
      ui.state.expenses.push({
        id: `exp_live_${Date.now()}_${i}`,
        date: today,
        name: e.name,
        category: e.category || "other",
        qty: e.qty || 1,
        unit: e.unit || "lần",
        unitPrice: e.unitPrice || e.amount,
        amount: Number(e.amount) || 0,
        vendor: e.vendor || "Chợ sáng",
        source: "voice",
        spreadDays: Number(e.spreadDays || 1),
        confidence: e.confidence || 0.95,
      });
    });
    const cnt = ui.pendingExpenses.length;
    ui.pendingExpenses = [];
    ui.voiceText = "";
    ui.closeMessages = []; // refresh close book summary
    await refreshAnalytics();
    showToast(`✓ Đã ghi ${cnt} khoản chi vào Moni Kinh Doanh!`);
    goto("home");
  });

  // Confirm Debt
  document.getElementById("btn-save-debts")?.addEventListener("click", async () => {
    const today = ui.state.shop.today;
    ui.pendingDebts.forEach((d, i) => {
      ui.state.debts.unshift({
        id: `debt_live_${Date.now()}_${i}`,
        direction: d.direction,
        person: d.person,
        phone: "0908 000 111",
        amount: Number(d.amount) || 0,
        note: d.note || "",
        dueDate: today,
        dueLabel: d.dueLabel || "Cuối tuần",
        status: d.dueLabel === "Hôm nay" ? "due_today" : "upcoming",
        category: d.category || "meat",
        paid: false,
        momoStreak: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      });
      // Payable supplier debt automatically counts into market cost (accrual)!
      if (d.direction === "payable") {
        ui.state.expenses.push({
          id: `exp_debt_${Date.now()}_${i}`,
          date: today,
          name: `Hàng lấy gối đầu (${d.person})`,
          category: d.category || "meat",
          qty: 1,
          unit: "lần",
          unitPrice: Number(d.amount) || 0,
          amount: Number(d.amount) || 0,
          vendor: d.person,
          source: "voice",
          spreadDays: 7,
          confidence: 0.95,
        });
      }
    });
    const cnt = ui.pendingDebts.length;
    ui.pendingDebts = [];
    ui.voiceText = "";
    await refreshAnalytics();
    showToast(`✓ Đã ghi ${cnt} khoản vào Sổ nợ!`);
    goto("debt");
  });

  // Receipt Scan
  document.getElementById("receipt-file-input")?.addEventListener("change", (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => runReceiptScan(reader.result, file.type || "image/jpeg", null);
    reader.readAsDataURL(file);
  });
  document.querySelectorAll(".sample-receipt-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.dataset.sampleId;
      const pngDataUrl = buildSampleReceiptPng(sid);
      runReceiptScan(pngDataUrl, "image/png", sid);
    });
  });
  document.getElementById("btn-rescan")?.addEventListener("click", () => {
    ui.scanImage = null;
    ui.scanResult = null;
    render();
  });
  document.getElementById("btn-save-scan")?.addEventListener("click", async () => {
    if (!ui.scanResult) return;
    const today = ui.state.shop.today;
    const vendor = ui.scanResult.vendor || "Chợ sáng";
    ui.scanResult.items.forEach((it, i) => {
      ui.state.expenses.push({
        id: `exp_scan_${Date.now()}_${i}`,
        date: today,
        name: it.name,
        category: it.category || "veg",
        qty: it.qty || 1,
        unit: it.unit || "lần",
        unitPrice: it.unitPrice || it.amount,
        amount: Number(it.amount) || 0,
        vendor,
        source: "receipt",
        spreadDays: 1,
        confidence: it.confidence || 0.92,
      });
    });
    const n = ui.scanResult.items.length;
    ui.scanImage = null;
    ui.scanResult = null;
    ui.closeMessages = [];
    await refreshAnalytics();
    showToast(`✓ Đã lưu ${n} món từ hóa đơn viết tay!`);
    goto("home");
  });

  // VietQR Vendor Pay
  document.querySelectorAll(".pay-vendor-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const vname = btn.dataset.vname;
      const vcat = btn.dataset.vcat;
      const vamt = Number(btn.dataset.vamt);
      ui.state.expenses.push({
        id: `exp_momo_${Date.now()}`,
        date: ui.state.shop.today,
        name: `Trả mối ${vname}`,
        category: vcat,
        qty: 1,
        unit: "lần",
        unitPrice: vamt,
        amount: vamt,
        vendor: vname,
        source: "momo_auto",
        spreadDays: 1,
        confidence: 1.0,
      });
      ui.closeMessages = [];
      await refreshAnalytics();
      showToast(`⚡ Đã chuyển ${fmtVnd(vamt)} & tự ghi vào sổ!`);
      goto("home");
    });
  });

  // Close Book Chat
  document.querySelectorAll(".close-chip").forEach((btn) => {
    btn.addEventListener("click", () => sendCloseBookMessage(btn.dataset.text));
  });
  document.getElementById("close-chat-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("close-chat-input");
    const txt = (inp?.value || "").trim();
    if (!txt) return;
    inp.value = "";
    sendCloseBookMessage(txt);
  });
  document.getElementById("btn-reclose")?.addEventListener("click", () => {
    initCloseBookChat();
    render();
  });
  document.getElementById("btn-close-deposit-jar")?.addEventListener("click", () => {
    if (!ui.jarDepositedToday) {
      ui.jarDepositedToday = true;
      ui.state.settings.rentJarBalance += 200000;
      saveLocalState(ui.state);
      showToast("✓ Đã cất 200.000đ vào Hũ Mặt Bằng trên Túi Thần Tài!");
      render();
    }
  });

  // Ledger Dashboard
  document.querySelectorAll(".month-switch").forEach((btn) => {
    btn.addEventListener("click", async () => {
      ui.selectedMonth = btn.dataset.month;
      ui.selectedBarDay = null;
      await refreshAnalytics(ui.selectedMonth);
      render();
    });
  });
  document.querySelectorAll(".bar-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.selectedBarDay = Number(btn.dataset.day);
      render();
    });
  });

  // Debt Book
  document.querySelectorAll("[data-debttab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.debtTab = btn.dataset.debttab;
      render();
    });
  });
  document.getElementById("btn-voice-debt")?.addEventListener("click", () => {
    ui.voiceText = "Chị Hoa sạp vải nợ 680, còn nợ cô Hạnh thịt 3 triệu tuần này";
    goto("voice");
  });
  document.querySelectorAll(".open-remind-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.activeDebtId = btn.dataset.id;
      goto("remind_debt");
    });
  });
  document.querySelectorAll(".open-supplier-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.activeDebtId = btn.dataset.id;
      goto("supplier_pay");
    });
  });
  document.querySelectorAll(".tone-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.remindTone = btn.dataset.tone;
      render();
    });
  });
  document.getElementById("btn-copy-remind")?.addEventListener("click", (e) => {
    navigator.clipboard?.writeText(e.currentTarget.dataset.msg || "").catch(() => {});
    showToast("Đã sao chép lời nhắc nợ!");
  });
  document.getElementById("btn-share-zalo")?.addEventListener("click", (e) => {
    navigator.clipboard?.writeText(e.currentTarget.dataset.msg || "").catch(() => {});
    showToast("Đã tạo thiệp QR & sao chép sẵn để dán gửi Zalo!");
  });
  document.getElementById("btn-mark-debt-paid")?.addEventListener("click", async (e) => {
    const id = e.currentTarget.dataset.id;
    const d = ui.state.debts.find((x) => x.id === id);
    if (d) d.paid = true;
    await refreshAnalytics();
    showToast("✓ Đã gạch nợ khách trả xong!");
    goto("debt");
  });
  document.getElementById("btn-ask-delay")?.addEventListener("click", () => {
    showToast("Đã soạn sẵn tin xin dời sang thứ Hai để cô gửi cô Hạnh!");
  });
  document.getElementById("btn-pay-supplier-now")?.addEventListener("click", async (e) => {
    const id = e.currentTarget.dataset.id;
    const d = ui.state.debts.find((x) => x.id === id);
    if (d) d.paid = true;
    await refreshAnalytics();
    showToast("⚡ Đã trả mối qua MoMo & cộng +1 tuần đúng hạn!");
    goto("debt");
  });

  // Ask Moni
  document.querySelectorAll(".ask-chip").forEach((btn) => {
    btn.addEventListener("click", () => sendAskMessage(btn.dataset.text));
  });
  document.getElementById("ask-chat-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("ask-chat-input");
    const txt = (inp?.value || "").trim();
    if (!txt) return;
    inp.value = "";
    sendAskMessage(txt);
  });

  // Export Excel
  document.querySelectorAll(".exp-month-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.exportMonth = btn.dataset.month;
      render();
    });
  });
  document.querySelectorAll(".exp-check-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.key;
      ui[k] = !ui[k];
      render();
    });
  });
  document.getElementById("btn-download-xlsx")?.addEventListener("click", async () => {
    ui.exportBusy = true;
    render();
    try {
      await apiExportExcel({
        state: ui.state,
        month: ui.exportMonth,
        includeS1a: ui.exportS1a,
        includeExpenses: ui.exportExpenses,
        includeSummary: ui.exportSummary,
      });
      showToast("✓ Đã tải file Excel (.xlsx) chuẩn S1a-HKD!");
    } catch {
      showToast("Có lỗi khi xuất Excel, vui lòng thử lại.");
    } finally {
      ui.exportBusy = false;
      render();
    }
  });

  // Scam Checker
  document.querySelectorAll(".scam-sample-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.scamInput = btn.dataset.text;
      runScamCheck();
    });
  });
  document.getElementById("scam-textarea")?.addEventListener("input", (e) => {
    ui.scamInput = e.target.value;
  });
  document.getElementById("btn-run-scam")?.addEventListener("click", runScamCheck);

  // Jars
  document.getElementById("btn-topup-rent-jar")?.addEventListener("click", () => {
    ui.state.settings.rentJarBalance = Math.min(
      ui.state.settings.rentJarTarget,
      ui.state.settings.rentJarBalance + 200000
    );
    saveLocalState(ui.state);
    showToast("✓ Đã cất thêm 200.000đ vào Hũ Mặt Bằng!");
    render();
  });

  // Tax Shield
  document.querySelectorAll(".exclude-tx-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tx = (ui.state.personalTxs || []).find((x) => x.id === btn.dataset.id);
      if (tx) {
        tx.excluded = true;
        tx.reason = btn.dataset.reason;
        saveLocalState(ui.state);
        showToast("✓ Đã lưu hồ sơ giải trình, loại khỏi doanh thu thuế!");
        render();
      }
    });
  });

  // Settings
  document.getElementById("btn-save-api-key")?.addEventListener("click", async () => {
    const val = document.getElementById("settings-api-key")?.value || "";
    saveApiKey(val);
    await refreshHealth();
    showToast(ui.aiStatus.connected ? `✓ Đã bật ${ui.aiStatus.provider}!` : "Đã chuyển về chế độ thử nhanh.");
    render();
  });
  document.getElementById("btn-reset-data")?.addEventListener("click", resetDemoData);
}

// ============================================================================
// AI ACTION RUNNERS
// ============================================================================
async function toggleMicrophone() {
  if (ui.recording) {
    ui.recording = false;
    try { ui.speechRec?.stop(); } catch {}
    try { ui.mediaRecorder?.stop(); } catch {}
    render();
    return;
  }

  // Try Web Speech API for instant Vietnamese transcript + MediaRecorder for live audio
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    try {
      const rec = new SR();
      rec.lang = "vi-VN";
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let t = "";
        for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
        ui.voiceText = t;
        const box = document.getElementById("voice-input");
        if (box) box.value = t;
      };
      rec.onend = () => {
        if (ui.recording) {
          ui.recording = false;
          render();
        }
      };
      ui.speechRec = rec;
      ui.recording = true;
      rec.start();
      render();
      return;
    } catch {}
  }

  // Fallback to MediaRecorder -> send real audio base64 to Gemini!
  if (navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      ui.audioChunks = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) ui.audioChunks.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(ui.audioChunks, { type: mr.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => {
          const b64 = String(reader.result || "").split(",")[1];
          runVoiceParse(ui.voiceText, b64, blob.type);
        };
        reader.readAsDataURL(blob);
      };
      ui.mediaRecorder = mr;
      ui.recording = true;
      mr.start();
      render();
      return;
    } catch {
      showToast("Trình duyệt chưa cấp quyền Micro — cô chọn câu mẫu hoặc gõ nhanh nhé!");
    }
  } else {
    showToast("Thiết bị không hỗ trợ Micro — cô chọn câu mẫu thử ngay bên dưới nhé!");
  }
}

async function runVoiceParse(text, audioBase64, audioMime) {
  ui.parsingVoice = true;
  render();
  try {
    const res = await apiParseVoice({ text, audioBase64, audioMime, state: ui.state });
    ui.pendingTranscript = res.transcript || text || "";
    ui.pendingExpenses = res.expenses || [];
    ui.pendingDebts = res.debts || [];
    ui.pendingPriceAlerts = res.priceAlerts || [];
    ui.pendingNote = res.assistantNote || "";

    if (ui.pendingDebts.length > 0 && ui.pendingExpenses.length === 0) {
      goto("confirm_debt");
    } else if (ui.pendingExpenses.length > 0) {
      goto("confirm_expense");
    } else {
      showToast(res.assistantNote || "Moni chưa nghe rõ khoản tiền, cô thử lại nhé!");
    }
  } catch {
    showToast("Không gọi được AI, vui lòng thử lại.");
  } finally {
    ui.parsingVoice = false;
    render();
  }
}

async function runReceiptScan(imageDataUrl, mimeType, sampleId) {
  ui.scanImage = imageDataUrl;
  ui.scanResult = null;
  ui.scanning = true;
  render();
  try {
    const res = await apiScanReceipt({ imageBase64: imageDataUrl, mimeType, sampleId });
    ui.scanResult = res;
  } catch {
    showToast("Lỗi khi đọc hóa đơn, cô thử lại nhé!");
  } finally {
    ui.scanning = false;
    render();
  }
}

async function sendCloseBookMessage(text) {
  ui.closeMessages.push({ role: "user", text });
  ui.closeBusy = true;
  ui.closeChips = [];
  render();

  try {
    const hist = ui.closeMessages.map((m) => ({ role: m.role, text: m.text }));
    const res = await apiChat({ mode: "close_book", message: text, history: hist, state: ui.state });
    const act = res.action || { type: "none" };
    const today = ui.state.shop.today;

    if (act.type === "add_expense" && act.amount > 0) {
      ui.state.expenses.push({
        id: `exp_cb_${Date.now()}`,
        date: today,
        name: act.name || "Chi phí lẻ",
        category: "veg",
        qty: 1,
        unit: "lần",
        unitPrice: act.amount,
        amount: act.amount,
        vendor: "Chợ sáng",
        source: "voice",
        spreadDays: 1,
        confidence: 0.95,
      });
      await refreshAnalytics();
    } else if (act.type === "record_leftover" && act.qty > 0) {
      ui.state.leftovers.push({
        id: `lo_live_${Date.now()}`,
        date: today,
        item: act.name || "Bún tươi",
        qty: Number(act.qty),
        unit: act.unit || "ký",
        estimatedLoss: Math.round(Number(act.qty) * 15000),
      });
      await refreshAnalytics();
    } else if (act.type === "record_revenue" || act.type === "skip_revenue") {
      const skipped = act.type === "skip_revenue";
      const revAmt = skipped ? 0 : Number(act.amount || 1980000);
      if (!skipped && revAmt > 0) {
        ui.state.revenues = ui.state.revenues.filter((r) => r.date !== today);
        ui.state.revenues.push({
          id: `rev_${today}`,
          date: today,
          amount: revAmt,
          note: "Bán bún",
          source: "self_reported",
        });
      }
      ui.state.closedToday = true;
      await refreshAnalytics();
      ui.closeDone = true;
      ui.closeResult = {
        skipped,
        todayRev: revAmt,
        todayDirect: ui.analytics.todayDirectCost,
        todayAmort: ui.analytics.todayAmortizedCost,
        todayProfit: revAmt - ui.analytics.todayDirectCost - ui.analytics.todayAmortizedCost,
        note: res.reply,
      };
      ui.closeBusy = false;
      render();
      return;
    }

    ui.closeStep = res.step || ui.closeStep + 1;
    ui.closeChips = res.quickChips || [];
    ui.closeMessages.push({ role: "assistant", text: res.reply });
  } catch {
    ui.closeMessages.push({ role: "assistant", text: "Moni hơi chậm chút, cô thử bấm lại nhé!" });
  } finally {
    ui.closeBusy = false;
    render();
  }
}

async function sendAskMessage(text) {
  ui.askMessages.push({ role: "user", text });
  ui.askBusy = true;
  render();
  try {
    const hist = ui.askMessages.map((m) => ({ role: m.role, text: m.text }));
    const res = await apiChat({ mode: "ask", message: text, history: hist, state: ui.state });
    ui.askMessages.push({
      role: "assistant",
      text: res.reply,
      citation: res.citation,
      citationSource: res.citationSource,
      cta: res.cta,
    });
  } catch {
    ui.askMessages.push({ role: "assistant", text: "Có lỗi kết nối AI, cô thử hỏi lại nhé!" });
  } finally {
    ui.askBusy = false;
    render();
  }
}

async function runScamCheck() {
  const txt = (ui.scamInput || "").trim();
  if (!txt) return showToast("Cô dán nội dung tin nhắn vào trước nhé!");
  ui.scamBusy = true;
  render();
  try {
    ui.scamResult = await apiCheckScam({ message: txt, state: ui.state });
  } catch {
    showToast("Lỗi khi kiểm tra tin nhắn.");
  } finally {
    ui.scamBusy = false;
    render();
  }
}

async function resetDemoData() {
  clearLocalState();
  const data = await fetchSeed();
  ui.state = data.state;
  ui.analytics = data.analytics;
  ui.closeMessages = [];
  ui.closeDone = false;
  ui.jarDepositedToday = false;
  ui.scanImage = null;
  ui.scanResult = null;
  ui.scamResult = null;
  saveLocalState(ui.state);
  setOnboarded();
  showToast("✓ Đã reset về 90 ngày dữ liệu Quán bún cô Lan!");
  goto("home");
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
async function boot() {
  const jpLogo = document.getElementById("jp-logo");
  if (jpLogo) jpLogo.innerHTML = appLogoSvg(54);

  // Desktop judge panel buttons
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setOnboarded();
      goto(btn.dataset.jump);
    });
  });
  document.getElementById("jp-open-settings")?.addEventListener("click", () => {
    setOnboarded();
    goto("settings");
  });
  document.getElementById("jp-reset-demo")?.addEventListener("click", resetDemoData);

  await refreshHealth();

  const saved = loadLocalState();
  if (saved && saved.expenses && saved.shop) {
    ui.state = saved;
    ui.selectedMonth = saved.shop.today.slice(0, 7);
    ui.exportMonth = ui.selectedMonth;
    await refreshAnalytics(ui.selectedMonth);
  } else {
    const data = await fetchSeed();
    ui.state = data.state;
    ui.analytics = data.analytics;
    ui.selectedMonth = data.state.shop.today.slice(0, 7);
    ui.exportMonth = ui.selectedMonth;
    saveLocalState(ui.state);
  }

  render();
}

boot();
