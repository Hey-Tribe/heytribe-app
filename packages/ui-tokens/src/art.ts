// Drawings shared by the web app and the phone app: the icon set, the HeyTribe mark and the family faces.
// Each is plain SVG markup, so the web draws it directly and the phone draws it with react-native-svg's SvgXml.
export const I: Record<string, string> = {
  tick:'<path d="M5 12l5 5 9-10"/>',
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  check:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 12l3 3 5-6"/>',
  cart:'<path d="M3 4h2l2.5 11h11L21 8H6.5"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', back:'<path d="M15 5l-7 7 7 7"/>', fwd:'<path d="M9 5l7 7-7 7"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  bellr:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  shieldk:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  moon2:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  download:'<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  bottle:'<path d="M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3z"/><path d="M8 12h8"/>',
  drop:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  pot:'<path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 10h20M9 6c0-1.5 1-2 1-3M14 6c0-1.5 1-2 1-3"/>',
  note:'<path d="M5 3h14v12l-6 6H5z"/><path d="M13 21v-6h6"/>',
  pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  car:'<path d="M4 16v-4l2-5h12l2 5v4z"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.3 0 4 1.5 4.6 4"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  grid:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  pill:'<path d="M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7z"/><path d="M7 7l7 7"/>',
  heart:'<path d="M12 20s-7-4.5-9-9a4.5 4.5 0 0 1 9-2.5A4.5 4.5 0 0 1 21 11c-2 4.5-9 9-9 9z"/>',
  book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  dollar:'<path d="M12 2v20M17 6.5c-1-1.5-3-2-5-2-2.5 0-4.5 1.2-4.5 3.4 0 4.6 10 2.4 10 7.1 0 2.3-2.2 3.5-5 3.5-2.3 0-4.4-.8-5.5-2.5"/>',
  file:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
  plane:'<path d="M3 13l18-8-6 15-3-6z"/><path d="M12 14l9-9"/>',
  phone:'<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  sliders:'<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  up:'<path d="M6 15l6-6 6 6"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  repeat:'<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  wrench:'<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5L17 4l3 3-2.5 2.5"/>'
};


export const SKINS = ["#F1C9A5", "#E2B48C", "#D9A27A", "#C98E66", "#9C6B4A", "#6E4A33"];
export const HAIRS = ["#1C1A1A", "#3B2A22", "#6E4A30", "#8A6142", "#C9A15E", "#9A9A9A"];
const okHex = (c: unknown, f: string) => (/^#[0-9a-fA-F]{6}$/.test(String(c)) ? String(c) : f);

/** One icon as a full SVG document (24 by 24, stroked in `color`). */
export function iconSvg(name: string, color: string, strokeWidth = 1.8): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${I[name] || ""}</svg>`;
}

/** The HeyTribe mark: a calendar with a heart. */
export function markSvg(body: string, heart: string): string {
  return `<svg viewBox="12 10 76 78"><rect x="14" y="20" width="72" height="66" rx="14" fill="none" stroke="${body}" stroke-width="6"/>` +
    `<path d="M14 34 A14 14 0 0 1 28 20 H72 A14 14 0 0 1 86 34 V40 H14 Z" fill="${body}"/>` +
    `<path d="M34 12 V26 M66 12 V26" fill="none" stroke="${body}" stroke-width="6" stroke-linecap="round"/>` +
    `<path transform="translate(50 60) scale(0.95)" d="M0 16 C-14 7 -18 0 -15 -6 C-12 -12 -4 -11 0 -5 C4 -11 12 -12 15 -6 C18 0 14 7 0 16 Z" fill="${heart}"/></svg>`;
}

export type FaceMember = { style?: string; skin?: string; hair?: string; color?: string };
/** A family member's face. `bg` and `shirt` are the member colour's background and solid tone. */
export function faceSvg(m: FaceMember, bg: string, shirt: string): string {
  const s = ["short", "long", "kid", "baby"].includes(m.style || "") ? m.style! : "short";
  const small = s === "kid" || s === "baby", hr = small ? 9.5 : 10, hy = small ? 22 : 21;
  const skin = okHex(m.skin, SKINS[1]), hair = okHex(m.hair, HAIRS[1]);
  const hp = {
    short: `<path d="M9.8 20.5 Q9.6 9.5 20 9.6 Q30.4 9.5 30.2 20.5 Q28.5 14.2 21 14.6 Q15 13.8 12.5 17 Q11 18.4 9.8 20.5Z" fill="${hair}"/>`,
    long: `<circle cx="20" cy="8.6" r="4.6" fill="${hair}"/><path d="M9.6 25 Q8.6 10.6 20 10.8 Q31.4 10.6 30.4 25 Q29.4 15.8 20 15.2 Q12.6 15.4 9.6 25Z" fill="${hair}"/>`,
    kid: `<path d="M10.6 20.5 Q10.2 12 20 11.8 Q29.8 12 29.4 20.5 L27 16.2 L24.4 18 L22 14.8 L19 17.6 L16.2 15 L13.6 17.8Z" fill="${hair}"/>`,
    baby: `<path d="M19 13.2 q1.4 -4.4 4.6 -2.6 q-2.6 0.2 -2.4 3" fill="none" stroke="${hair}" stroke-width="1.6" stroke-linecap="round"/>`,
  }[s as "short"];
  return `<svg viewBox="0 0 40 40"><defs><clipPath id="c"><circle cx="20" cy="20" r="20"/></clipPath></defs><g clip-path="url(#c)">` +
    `<circle cx="20" cy="20" r="20" fill="${bg}"/><path d="M7 41 Q8 31 20 31 Q32 31 33 41Z" fill="${shirt}"/>` +
    `<circle cx="20" cy="${hy}" r="${hr}" fill="${skin}"/>${hp}` +
    `<circle cx="14.6" cy="${hy + 3.6}" r="1.6" fill="#E59A8A" opacity=".45"/><circle cx="25.4" cy="${hy + 3.6}" r="1.6" fill="#E59A8A" opacity=".45"/>` +
    `<circle cx="16.6" cy="${hy + 0.6}" r="1.15" fill="#2F3B45"/><circle cx="23.4" cy="${hy + 0.6}" r="1.15" fill="#2F3B45"/>` +
    `<path d="M17.6 ${hy + 4.2} Q20 ${hy + 6.2} 22.4 ${hy + 4.2}" fill="none" stroke="#2F3B45" stroke-width="1.1" stroke-linecap="round"/></g></svg>`;
}
