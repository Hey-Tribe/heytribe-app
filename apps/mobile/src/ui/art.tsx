// The web app's drawings on the phone: the same icon set, HeyTribe mark and family faces (from @heytribe/ui-tokens).
import { SvgXml } from "react-native-svg";
import { View, useColorScheme } from "react-native";
import { faceSvg, iconSvg, markSvg, member as MEMBER_TONES, type MemberColor } from "@heytribe/ui-tokens";
import type { Member } from "@/lib/types";
import { useColors } from "./theme";

export function Ico({ n, s = 22, sw = 1.8, color }: { n: string; s?: number; sw?: number; color?: string }) {
  const c = useColors();
  return <SvgXml xml={iconSvg(n, color || c.ink, sw)} width={s} height={s} accessible={false} />;
}

export function Mark({ w, body, heart }: { w: number; body?: string; heart?: string }) {
  const c = useColors();
  return <SvgXml xml={markSvg(body || c.sage, heart || c.sageInk)} width={w} height={Math.round((w * 78) / 76)} accessible={false} />;
}

const okColor = (x?: string): MemberColor => (["sage", "blue", "rose", "olive", "sand"].includes(x || "") ? (x as MemberColor) : "sage");

export function Face({ m, size = 36 }: { m?: Partial<Member> | null; size?: number }) {
  const c = useColors(), dark = useColorScheme() === "dark";
  if (!m) return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.line }} />;
  const tone = okColor(m.color);
  const xml = faceSvg(m as never, (dark ? MEMBER_TONES.dark : MEMBER_TONES.light)[tone], MEMBER_TONES.dot[tone]);
  return <View accessibilityLabel={m.name} style={{ width: size, height: size }}><SvgXml xml={xml} width={size} height={size} /></View>;
}

/** A small overlapping row of faces (used for "everyone"). */
export function Faces({ list, size = 22 }: { list: Partial<Member>[]; size?: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row" }}>
      {list.slice(0, 4).map((m, i) => (
        <View key={m.id || i} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: size, borderWidth: 1.5, borderColor: c.surface }}><Face m={m} size={size} /></View>
      ))}
    </View>
  );
}
