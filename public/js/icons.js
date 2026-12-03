// Signature MoMo Colorful Duotone SVG Icons, Moni Mascot, VietQR & Sample Handwritten Receipt Generator

export function momoIcon(kind, size = 36) {
  const map = {
    camera_bill: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#FFF0F6"/>
      <path d="M12 15.5a2.5 2.5 0 0 1 2.5-2.5h1.8l1.2-2h5l1.2 2h1.8a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5h-11a2.5 2.5 0 0 1-2.5-2.5v-10z" fill="#EB228B"/>
      <circle cx="20" cy="20.5" r="4.2" fill="#FFFFFF"/>
      <circle cx="20" cy="20.5" r="2" fill="#EB228B"/>
      <circle cx="25.2" cy="16.2" r="1.2" fill="#FDE047"/>
    </svg>`,
    vietqr_bank: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#EFF6FF"/>
      <path d="M20 10l10 5.5v2H10v-2L20 10z" fill="#2563EB"/>
      <rect x="12.5" y="19" width="2.8" height="7.5" rx="1" fill="#3B82F6"/>
      <rect x="18.6" y="19" width="2.8" height="7.5" rx="1" fill="#3B82F6"/>
      <rect x="24.7" y="19" width="2.8" height="7.5" rx="1" fill="#3B82F6"/>
      <rect x="10" y="27.5" width="20" height="2.6" rx="1.3" fill="#1D4ED8"/>
      <circle cx="28" cy="26" r="4.5" fill="#EF4444"/>
      <path d="M26.5 26h3M28 24.5v3" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`,
    s1a_ledger: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#ECFDF5"/>
      <path d="M13 10.5A2.5 2.5 0 0 1 15.5 8h9A2.5 2.5 0 0 1 27 10.5v19l-3.5-2-3.5 2-3.5-2-3.5 2v-19z" fill="#10B981"/>
      <path d="M16.5 14.5h7M16.5 18.5h7M16.5 22.5h4.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    debt_book: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#FFF7ED"/>
      <rect x="12" y="9.5" width="16.5" height="21" rx="3.5" fill="#F97316"/>
      <rect x="10" y="13" width="4" height="2.5" rx="1" fill="#EA580C"/>
      <rect x="10" y="18.5" width="4" height="2.5" rx="1" fill="#EA580C"/>
      <rect x="10" y="24" width="4" height="2.5" rx="1" fill="#EA580C"/>
      <path d="M17 16h8M17 20.5h6M17 25h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    tui_than_tai: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#FEF2F2"/>
      <path d="M15.5 12h9l-1.5 3.5h-6L15.5 12z" fill="#F59E0B"/>
      <path d="M12.5 24c0-5 3.2-8.5 7.5-8.5s7.5 3.5 7.5 8.5c0 4.2-3 6.5-7.5 6.5s-7.5-2.3-7.5-6.5z" fill="#EF4444"/>
      <rect x="15.5" y="14.5" width="9" height="2.4" rx="1.2" fill="#FDE047"/>
      <circle cx="20" cy="23.5" r="4.2" fill="#FDE047"/>
      <text x="20" y="26" text-anchor="middle" fill="#B91C1C" font-family="'Be Vietnam Pro',sans-serif" font-size="7.5" font-weight="800">₫</text>
    </svg>`,
    vay_nhanh: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#FFFBEB"/>
      <circle cx="21" cy="14.5" r="5" fill="#F59E0B"/>
      <text x="21" y="17" text-anchor="middle" fill="#fff" font-family="'Be Vietnam Pro',sans-serif" font-size="7.5" font-weight="800">$</text>
      <path d="M10 24.5c2.2-2 4.8-2.2 7.5-1l4 1.5h5.5c1.3 0 2 .9 1.6 2-.5 1.4-2.2 2.5-4.4 2.5H16l-4.5-1.5-1.5-3.5z" fill="#F97316"/>
    </svg>`,
    scam_shield: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#F0FDFA"/>
      <path d="M20 9.5l9 3.5v6.8c0 5.5-3.7 9.6-9 11.2-5.3-1.6-9-5.7-9-11.2V13l9-3.5z" fill="#0D9488"/>
      <path d="M16.5 20.2l2.4 2.4 4.8-5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
    ask_moni: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
      <rect x="4" y="4" width="32" height="32" rx="11" fill="#FAF5FF"/>
      <path d="M11 14.5A4.5 4.5 0 0 1 15.5 10h9A4.5 4.5 0 0 1 29 14.5v7a4.5 4.5 0 0 1-4.5 4.5H18l-4.5 3.5V26A4.5 4.5 0 0 1 11 21.5v-7z" fill="#A855F7"/>
      <path d="M20 13.5l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#FDE047"/>
    </svg>`,
    meat: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#FEF2F2"/>
      <ellipse cx="18" cy="18" rx="9.5" ry="7.5" fill="#EF4444"/>
      <ellipse cx="18" cy="18" rx="6.5" ry="4.5" fill="#FCA5A5"/>
      <circle cx="15.5" cy="17.5" r="2.2" fill="#FFFFFF"/>
    </svg>`,
    noodle: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#FFFBEB"/>
      <path d="M9 19h18c0 5-4 8.5-9 8.5S9 24 9 19z" fill="#F59E0B"/>
      <path d="M12 15.5c1.5-2.5 3-2.5 4.5 0M18 14.5c1.5-2.5 3-2.5 4.5 0" stroke="#D97706" stroke-width="2" stroke-linecap="round"/>
      <line x1="8" y1="19" x2="28" y2="19" stroke="#B45309" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
    gas: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#FFF7ED"/>
      <path d="M18 8c3.5 4 6.5 7 6.5 11.5a6.5 6.5 0 1 1-13 0c0-2.4 1.1-4.8 2.6-6.8.3 1.7 1.4 2.5 2.4 2.5-.5-2.6.2-5 1.5-7.2z" fill="#F97316"/>
      <path d="M18 16.5c1.8 2 3 3.4 3 5.2a3 3 0 1 1-6 0c0-1.8 1.2-3.2 3-5.2z" fill="#FDE047"/>
    </svg>`,
    veg: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#ECFDF5"/>
      <path d="M10 24c0-8 6-14 15-14 0 9-6 15-15 14z" fill="#10B981"/>
      <path d="M11 24l10-10" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    rent: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#EFF6FF"/>
      <path d="M9 17.5L18 10l9 7.5V26a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2v-8.5z" fill="#3B82F6"/>
      <rect x="15.5" y="20" width="5" height="8" rx="1.5" fill="#FFFFFF"/>
    </svg>`,
    lock: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#EFF6FF"/>
      <path d="M13.5 16v-2.5a4.5 4.5 0 0 1 9 0V16" stroke="#2563EB" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="10.5" y="16" width="15" height="11" rx="3.5" fill="#3B82F6"/>
      <circle cx="18" cy="21.5" r="1.8" fill="#fff"/>
    </svg>`,
    other: `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="11" fill="#F3F4F6"/>
      <circle cx="18" cy="18" r="8" fill="#6B7280"/>
      <path d="M18 14v8M14 18h8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
  };
  return map[kind] || map.other;
}

export function momoPill(size = "sm") {
  if (size === "xs") {
    return `<span style="display:inline-flex;flex-direction:column;align-items:center;justify-content:center;background:#EB228B;color:#fff;border-radius:6px;padding:1px 5px;line-height:.88;font-size:8px;font-weight:800"><span>mo</span><span>mo</span></span>`;
  }
  return `<span style="display:inline-flex;align-items:center;justify-content:center;background:#EB228B;color:#fff;border-radius:10px;padding:3px 9px;font-size:11px;font-weight:800">momo</span>`;
}

export function moniSvg(size = 44, variant = "happy") {
  const id = `m_${size}_${variant}_${Math.floor(Math.random() * 9999)}`;
  const isLight = variant === "white" || variant === "listen";
  const body = isLight ? "#FFFFFF" : `url(#${id})`;
  const eye = isLight ? "#EB228B" : "#FFFFFF";
  const mouth = variant === "listen"
    ? `<circle cx="50" cy="63" r="6.5" fill="${eye}"/>`
    : `<path d="M39 60c3 7 19 7 22 0" fill="none" stroke="${eye}" stroke-width="4.2" stroke-linecap="round"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" style="flex:none;display:block">
    <defs>
      <radialGradient id="${id}" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#FF5CB0"/>
        <stop offset="55%" stop-color="#EB228B"/>
        <stop offset="100%" stop-color="#B80D68"/>
      </radialGradient>
    </defs>
    <rect x="8" y="12" width="84" height="78" rx="38" fill="${body}"/>
    <ellipse cx="35" cy="46" rx="5.5" ry="7.5" fill="${eye}"/>
    <ellipse cx="65" cy="46" rx="5.5" ry="7.5" fill="${eye}"/>
    <ellipse cx="23" cy="57" rx="7" ry="4" fill="#F9A8D4" opacity="0.72"/>
    <ellipse cx="77" cy="57" rx="7" ry="4" fill="#F9A8D4" opacity="0.72"/>
    ${mouth}
    ${variant === "happy" ? '<path d="M88 12l2.5 5.5L96 20l-5.5 2.5L88 28l-2.5-5.5L80 20l5.5-2.5z" fill="#FDE047"/>' : ""}
  </svg>`;
}

export function appLogoSvg(size = 48) {
  const r = Math.round(size * 0.28);
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" style="flex:none;display:block;filter:drop-shadow(0 6px 14px rgba(235,34,139,.28))">
    <defs><linearGradient id="mlg_${size}" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FF4DA6"/><stop offset="100%" stop-color="#D8167A"/></linearGradient></defs>
    <rect width="64" height="64" rx="${r}" fill="url(#mlg_${size})"/>
    <rect x="16" y="16" width="28" height="32" rx="7" fill="#FFFFFF" fill-opacity="0.97"/>
    <path d="M23 26h14M23 33h10M23 40h7" stroke="#EB228B" stroke-width="3" stroke-linecap="round"/>
    <circle cx="46" cy="18" r="8" fill="#FDE047"/>
    <path d="M46 13.5l1.3 3.2L50.5 18l-3.2 1.3L46 22.5l-1.3-3.2L41.5 18l3.2-1.3z" fill="#EB228B"/>
  </svg>`;
}

export function shopAvatarSvg(size = 48) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 56 56" fill="none" style="flex:none;display:block">
    <defs><linearGradient id="sbg_${size}" x1="0" y1="0" x2="56" y2="56" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFE4F2"/><stop offset="100%" stop-color="#FEF3C7"/></linearGradient></defs>
    <rect width="56" height="56" rx="${Math.round(size * 0.32)}" fill="url(#sbg_${size})"/>
    <path d="M13 28h30c0 9-6.5 15-15 15s-15-6-15-15z" fill="#EB228B"/>
    <path d="M11 28h34" stroke="#B80D68" stroke-width="3" stroke-linecap="round"/>
    <path d="M20 23c0-3 2-4 2-7M28 22c0-3 2-4 2-7M36 23c0-3 2-4 2-7" stroke="#F59E0B" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="23" cy="34" r="2.2" fill="#FDE047"/>
    <circle cx="33" cy="34" r="2.2" fill="#FFFFFF" opacity="0.85"/>
  </svg>`;
}

export function qrSvg(size = 152, seed = 680000) {
  const finders = [
    [0,0,7,7,"#1F1222"],[1,1,5,5,"#fff"],[2,2,3,3,"#1F1222"],
    [14,0,7,7,"#1F1222"],[15,1,5,5,"#fff"],[16,2,3,3,"#1F1222"],
    [0,14,7,7,"#1F1222"],[1,15,5,5,"#fff"],[2,16,3,3,"#1F1222"],
  ];
  let rects = finders.map(([x,y,w,h,f]) => `<rect x="${x*8+12}" y="${y*8+12}" width="${w*8}" height="${h*8}" rx="${w>=5?1.5:.6}" fill="${f}"/>`).join("");
  for (let x = 0; x < 21; x++) {
    for (let y = 0; y < 21; y++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      if (x >= 7 && x <= 13 && y >= 7 && y <= 13) continue;
      if (((x * 17 + y * 31 + seed) % 7) < 3) {
        rects += `<rect x="${x*8+12}" y="${y*8+12}" width="6.5" height="6.5" rx="1.6" fill="#1F1222"/>`;
      }
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 192 192" fill="none" style="display:block">
    <rect width="192" height="192" rx="18" fill="#FFFFFF"/>
    ${rects}
    <rect x="74" y="74" width="44" height="44" rx="12" fill="#FFFFFF"/>
    <rect x="78" y="78" width="36" height="36" rx="9" fill="#EB228B"/>
    <text x="96" y="101" text-anchor="middle" fill="#FFFFFF" font-family="'Be Vietnam Pro',sans-serif" font-size="11" font-weight="800">momo</text>
  </svg>`;
}

/**
 * Render an authentic-looking handwritten Vietnamese market receipt onto an offscreen Canvas
 * and export as real PNG Data URL so it can be sent to Gemini Vision API live!
 */
export function buildSampleReceiptPng(sampleId = "sample_veg") {
  const canvas = document.createElement("canvas");
  canvas.width = 520;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");

  // Warm notebook paper background
  ctx.fillStyle = "#FBF7EE";
  ctx.fillRect(0, 0, 520, 600);

  // Horizontal lined paper
  ctx.strokeStyle = "#E4DCC8";
  ctx.lineWidth = 2;
  for (let y = 95; y < 560; y += 64) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(492, y);
    ctx.stroke();
  }

  // Vertical margin line
  ctx.strokeStyle = "#F3C6D4";
  ctx.beginPath();
  ctx.moveTo(56, 20);
  ctx.lineTo(56, 580);
  ctx.stroke();

  const isMeat = sampleId === "sample_meat";
  ctx.fillStyle = "#6B5E4C";
  ctx.font = "700 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText(isMeat ? "MỐI THỊT CÔ HẠNH · 23/11" : "PHIẾU RAU CHỢ SÁNG · 23/11", 72, 62);

  const lines = isMeat
    ? [
        ["Thịt ba rọi  3kg", "405k", 1.0],
        ["Giò heo  2kg", "250k", 1.0],
        ["Xương ống  3kg", "240k", 0.55],
      ]
    : [
        ["Rau thơm", "60k", 1.0],
        ["Giá đỗ  3kg", "45k", 1.0],
        ["Hành lá", "40k", 1.0],
        ["Chanh  2kg", "40k", 0.52],
      ];

  ctx.font = "italic 30px Georgia, serif";
  lines.forEach(([label, price, alpha], i) => {
    const y = 148 + i * 64;
    ctx.fillStyle = `rgba(30, 41, 59, ${alpha})`;
    ctx.fillText(label, 72, y);
    ctx.textAlign = "right";
    ctx.fillText(price, 476, y);
    ctx.textAlign = "left";
  });

  const totalY = 148 + lines.length * 64 + 34;
  ctx.strokeStyle = "#9CA3AF";
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(72, totalY - 38);
  ctx.lineTo(476, totalY - 38);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#EB228B";
  ctx.font = "italic bold 32px Georgia, serif";
  ctx.fillText("Tổng:", 72, totalY);
  ctx.textAlign = "right";
  ctx.fillText(isMeat ? "895.000đ" : "185.000đ", 476, totalY);
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}
