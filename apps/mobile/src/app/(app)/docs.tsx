// Documents: where the important papers are and when they expire (the web app's Documents).
import { useCol } from "@/lib/store";
import { dayDiff, todayKey } from "@/lib/dates";
import { DKIND, label } from "@/lib/entities";
import { memberName } from "@/lib/family";
import { fmtDay } from "@/lib/today";
import type { Doc, Member } from "@/lib/types";
import { EntList } from "@/ui/EntList";
import { IconBox, Tag } from "@/ui/web";

export default function Docs() {
  const members = useCol<Member>("members"), k = todayKey();
  return (
    <EntList<Doc> title="Documents" kind="doc" col="docs" add="Add a document" filter={d => !!d.title}
      intro="Keep track of where the important papers are and when they expire. Avoid storing full ID or account numbers here."
      empty={{ title: "no documents yet", body: "Passports, insurance cards, birth certificates, warranties. Add them once and HeyTribe reminds you before they expire." }}
      groups={list => [{ title: "", items: list.slice().sort((a, b) => String(a.expires || "9999").localeCompare(String(b.expires || "9999")) || a.title.localeCompare(b.title)) }]}
      row={d => {
        const n = d.expires ? dayDiff(k, d.expires) : null;
        return {
          title: d.title, extra: d.member && d.member !== "all" ? memberName(members, d.member) : undefined,
          sub: [label(DKIND, d.kind) || "Other", d.where ? "Kept: " + d.where : ""].filter(Boolean).join(" · "),
          left: <IconBox icon="file" tone="blue" size={38} />,
          right: n != null ? <Tag tone={n < 0 ? "warn" : n <= 90 ? "sand" : "muted"}>{n < 0 ? "expired" : "exp. " + fmtDay(d.expires!)}</Tag> : null,
        };
      }} />
  );
}
