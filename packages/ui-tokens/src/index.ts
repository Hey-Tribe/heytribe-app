// HeyTribe design tokens, shared by the web app (src/tribe/app.css uses the same values as CSS variables)
// and the phone app (apps/mobile/src/ui/theme.ts). Calm off-white ground, slate ink, one sage accent,
// soft rounded cards, one typeface (Atkinson Hyperlegible Next).
export const light = {
  bg: "#FBFCFA", surface: "#FFFFFF", ink: "#2F3B45", muted: "#555E67", faint: "#8A9399", line: "#E1E6E1", hairline: "#EEF1EE",
  sage: "#5E8C7A", sageBtn: "#527F6D", sageInk: "#46705F", sageSoft: "#E6EEE9", pillOn: "#DCE8E1", pill: "#F0F3F0",
  onSage: "#FFFFFF", danger: "#A4463A", star: "#76592A", toast: "#2F3B45",
  // the web app's extra tones (app.css): deep green, ink tones for rose/blue/sand, a lighter faint for the bar, fridge notes
  deep: "#3E5A55", rose: "#B08A84", roseInk: "#7A5852", blueInk: "#43627A", sandInk: "#76592A", barFaint: "#A3AAA7",
  noteWhite: "#FFFFFF", noteSage: "#E2EBE4", noteRose: "#F0E4E1", noteBlue: "#E3E9EE", noteSand: "#F3EBDD", fridgeA: "#EEF2EF",
};
export type Colors = typeof light;
export const dark: Colors = {
  bg: "#151B1F", surface: "#1E262C", ink: "#E6EBE8", muted: "#A3ADB2", faint: "#7D878D", line: "#2D373E", hairline: "#26303A",
  sage: "#6E9F8B", sageBtn: "#4C7766", sageInk: "#93C2AD", sageSoft: "#22332D", pillOn: "#2A3E36", pill: "#242E35",
  onSage: "#FFFFFF", danger: "#E07A6C", star: "#D9B36E", toast: "#E6EBE8",
  deep: "#2B3F39", rose: "#B08A84", roseInk: "#D2ABA4", blueInk: "#9DBAD0", sandInk: "#D9B97E", barFaint: "#6E797F",
  noteWhite: "#283036", noteSage: "#25362F", noteRose: "#3A2C2A", noteBlue: "#25313F", noteSand: "#393226", fridgeA: "#1B2327",
};
// Family member colours, keyed by the `color` names stored on each member.
export const MEMBER_COLORS = ["sage", "blue", "rose", "olive", "sand"] as const;
export type MemberColor = (typeof MEMBER_COLORS)[number];
export const member = {
  light: { sage: "#D7E5DC", blue: "#D9E3EB", rose: "#EFE0DC", olive: "#E6E8D7", sand: "#F1E7D3" } as Record<MemberColor, string>,
  dark: { sage: "#23352E", blue: "#223040", rose: "#3A2A28", olive: "#2E3226", sand: "#3A3224" } as Record<MemberColor, string>,
  dot: { sage: "#5E8C7A", blue: "#6B8BA4", rose: "#B08A84", olive: "#8A8F6B", sand: "#C9A66B" } as Record<MemberColor, string>,
};
export const font = {
  family: "Atkinson Hyperlegible Next",
  regular: "AtkinsonHyperlegibleNext_400Regular", medium: "AtkinsonHyperlegibleNext_500Medium",
  semibold: "AtkinsonHyperlegibleNext_600SemiBold", bold: "AtkinsonHyperlegibleNext_700Bold",
};
export const radius = { card: 18, pill: 999, field: 12 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
// CSS custom properties for the web, from the same values.
export function cssVariables(c: Colors = light): string {
  return Object.entries(c).map(([k, v]) => `--ht-${k.replace(/[A-Z]/g, m => "-" + m.toLowerCase())}: ${v};`).join(" ");
}

export * from "./art";
