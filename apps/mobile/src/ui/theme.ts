// HeyTribe colors and type, the same tokens as the web app (spa/app.css) and the approved page mockup:
// calm off-white ground, slate ink, one sage accent, soft rounded cards, one typeface.
import { useColorScheme } from "react-native";

import { light, dark, member, type Colors } from "@heytribe/ui-tokens";
export type { Colors };
export const useColors = () => (useColorScheme() === "dark" ? dark : light);

// Family member colors, keyed by the `color` names the web app stores (COLORS in spa/app.js, --m-* in app.css).
export { MEMBER_COLORS } from "@heytribe/ui-tokens";
export const MEMBER = member as { light: Record<string, string>; dark: Record<string, string>; dot: Record<string, string> };

export const font = {
  regular: "AtkinsonHyperlegibleNext_400Regular",
  medium: "AtkinsonHyperlegibleNext_500Medium",
  semibold: "AtkinsonHyperlegibleNext_600SemiBold",
  bold: "AtkinsonHyperlegibleNext_700Bold",
};
export const space = { gutter: 20, card: 18, gap: 10, section: 22 };
export const radius = { card: 18, pill: 999, sheet: 24, input: 14 };
