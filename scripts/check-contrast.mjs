/**
 * Verifies WCAG 2.1 AA contrast ratios (>= 4.5:1 for normal text, >= 3:1 for large UI)
 * across every Midnight Ink & Saffron token combination in light and dark themes.
 */

function hexToRgb(hex) {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function relativeLuminance({ r, g, b }) {
  const linear = [r, g, b].map((v) => {
    const srgb = v / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(hexToRgb(fgHex));
  const l2 = relativeLuminance(hexToRgb(bgHex));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const CHECKS = [
  // Light theme
  { label: "Light primary text on canvas", fg: "#121826", bg: "#fbf7f0", min: 4.5 },
  { label: "Light primary text on surface", fg: "#121826", bg: "#ffffff", min: 4.5 },
  { label: "Light muted text on canvas", fg: "#4b566b", bg: "#fbf7f0", min: 4.5 },
  { label: "Light muted text on surface", fg: "#4b566b", bg: "#ffffff", min: 4.5 },
  { label: "Light muted text on elevated", fg: "#4b566b", bg: "#f3ede2", min: 4.5 },
  { label: "Light ink on saffron CTA", fg: "#121826", bg: "#ffb020", min: 4.5 },
  { label: "Light saffron text on surface", fg: "#8f4e00", bg: "#ffffff", min: 4.5 },
  { label: "Light saffron text on soft pill", fg: "#8f4e00", bg: "#fff2d6", min: 4.5 },
  { label: "Light mint text on surface", fg: "#0b6e54", bg: "#ffffff", min: 4.5 },
  { label: "Light mint text on soft pill", fg: "#0b6e54", bg: "#dff7ef", min: 4.5 },
  { label: "Light coral text on surface", fg: "#b32828", bg: "#ffffff", min: 4.5 },
  { label: "Light coral text on soft pill", fg: "#b32828", bg: "#fde8e8", min: 4.5 },
  { label: "Light violet text on surface", fg: "#4c3dc2", bg: "#ffffff", min: 4.5 },
  { label: "Light violet text on soft pill", fg: "#4c3dc2", bg: "#ece9fe", min: 4.5 },

  // Dark theme
  { label: "Dark primary text on canvas", fg: "#f4f1ea", bg: "#0b0f1a", min: 4.5 },
  { label: "Dark primary text on surface", fg: "#f4f1ea", bg: "#131a2b", min: 4.5 },
  { label: "Dark muted text on canvas", fg: "#a8b3c7", bg: "#0b0f1a", min: 4.5 },
  { label: "Dark muted text on surface", fg: "#a8b3c7", bg: "#131a2b", min: 4.5 },
  { label: "Dark muted text on elevated", fg: "#a8b3c7", bg: "#1b243b", min: 4.5 },
  { label: "Dark ink on saffron CTA", fg: "#0b0f1a", bg: "#ffb020", min: 4.5 },
  { label: "Dark saffron accent on surface", fg: "#ffb020", bg: "#131a2b", min: 4.5 },
  { label: "Dark mint accent on surface", fg: "#2dd4a7", bg: "#131a2b", min: 4.5 },
  { label: "Dark coral accent on surface", fg: "#ff7a7a", bg: "#131a2b", min: 4.5 },
  { label: "Dark violet accent on surface", fg: "#a79bff", bg: "#131a2b", min: 4.5 },

  // Step 10 Auth Stage & Frosted Panel surfaces
  { label: "Light primary text on auth paper card", fg: "#121826", bg: "#fffdf9", min: 4.5 },
  { label: "Light muted text on auth stage cream", fg: "#4b566b", bg: "#f7efe0", min: 4.5 },
  { label: "Light primary text on stage flashcard back", fg: "#121826", bg: "#f4ecdc", min: 4.5 },
  { label: "Light saffron text on auth glass", fg: "#8f4e00", bg: "#fffdf9", min: 4.5 },
  { label: "Dark primary text on auth flashcard front", fg: "#f4f1ea", bg: "#172036", min: 4.5 },
  { label: "Dark primary text on auth flashcard back", fg: "#f4f1ea", bg: "#1a243d", min: 4.5 },
  { label: "Dark muted text on auth flashcard back", fg: "#a8b3c7", bg: "#1a243d", min: 4.5 },
  { label: "Dark saffron text on auth flashcard back", fg: "#ffb020", bg: "#1a243d", min: 4.5 },
];

let failed = false;
for (const c of CHECKS) {
  const ratio = contrastRatio(c.fg, c.bg);
  const ok = ratio >= c.min;
  console.log(`${ok ? "PASS" : "FAIL"} ${ratio.toFixed(2)}:1 (min ${c.min}:1) — ${c.label}`);
  if (!ok) failed = true;
}

if (failed) {
  process.exit(1);
}
