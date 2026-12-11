import { useState } from "react";
import { Pressable, View } from "react-native";
import { SvgXml } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { useCol, useFamily } from "@/lib/store";
import { addDays, DOW, dowIdx, ymd } from "@/lib/dates";
import { choreDays, choreDone, DEFAULT_GOAL, isBaby, monday, sortMembers } from "@/lib/family";
import type { Chore, Member } from "@/lib/types";
import { Button, Confirm, Field, Page, Sheet, T, useToast } from "@/ui/kit";
import { Ico } from "@/ui/art";
import { AddBtn, Empty, Eyebrow, PersonChips } from "@/ui/web";
import { DayPicker, MemberPicker } from "@/ui/pickers";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";

const DOW1 = ["M", "T", "W", "T", "F", "S", "S"];

// The web app's chore chart (apps/web/src/tribe/views/Plan.jsx, Chores): pick a person, stamp a star for each
// chore done this week, and fill the jar toward their reward.
export default function Chores() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const chores = useCol<Chore>("chores").filter(x => x.title);
  const members = sortMembers(useCol<Member>("members"));
  const people = members.filter(m => !isBaby(m));
  const [who, setWho] = useState<string | null>(null);
  const [edit, setEdit] = useState<Partial<Chore> | null>(null);
  const [rewardFor, setRewardFor] = useState<Member | null>(null);
  const cur = people.find(m => m.id === who) || people.find(m => m.style === "kid") || people[0];
  const base = monday(), tIdx = dowIdx(new Date());
  const list = chores.filter(ch => ch.member === cur?.id);
  const stamp = (ch: Chore, day: string) => save(fam.merge("chores", ch.id, { done: { [day]: choreDone(ch, day) ? null : true } }));
  const remove = (ch: Chore) => { save(fam.remove("chores", ch.id)); toast({ text: "Chore deleted", undo: () => save(fam.set("chores", ch.id, ch)) }); };
  let stars = 0;
  list.forEach(ch => [...Array(7)].forEach((_, i) => { if (choreDone(ch, ymd(addDays(base, i)))) stars++; }));
  const goal = Math.max(1, Number(cur?.goal) || DEFAULT_GOAL), level = Math.min(1, stars / goal);
  const cheer = level >= 1 ? `You did it, ${cur?.name}!` : level >= 0.75 ? `Almost there, ${cur?.name}!` : level > 0 ? "Keep stamping" : "First star today?";

  return (
    <Page title="Chore chart" actions={<AddBtn label="Add a chore" onPress={() => setEdit({ member: cur?.id })} />}>
      <PersonChips list={people} sel={cur?.id} onPick={setWho} style={{ marginTop: 0 }} />
      {list.length ? (
        <View style={{ marginTop: 16 }}>
          <View style={{ flexDirection: "row", paddingBottom: 6 }}>
            <View style={{ width: "30%" }} />
            {DOW1.map((d, i) => <T key={i} size={12} weight={i === tIdx ? "semibold" : "regular"} color={i === tIdx ? c.ink : c.muted} center style={{ flex: 1 }}>{d}</T>)}
          </View>
          {list.map(ch => {
            const days = choreDays(ch);
            return (
              <View key={ch.id} style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: c.line, paddingVertical: 7 }}>
                <Pressable onPress={() => setEdit(ch)} accessibilityRole="button" style={{ width: "30%", paddingRight: 6 }}><T size={14} weight="medium">{ch.title}</T></Pressable>
                {[...Array(7)].map((_, i) => {
                  const day = ymd(addDays(base, i)), done = choreDone(ch, day);
                  return <View key={i} style={{ flex: 1, alignItems: "center" }}><Stamp kind={!days.includes(i) ? "off" : done ? "done" : i > tIdx ? "later" : i === tIdx ? "today" : "miss"}
                    label={`${ch.title} ${i === tIdx ? "today" : DOW[i]}`} onPress={() => stamp(ch, day)} /></View>;
                })}
              </View>
            );
          })}
        </View>
      ) : <View style={{ marginTop: 16 }}><Empty hand={`no chores for ${cur?.name || "them"} yet`} body="Tap + to give them a job and start stamping." /></View>}
      <View style={{ marginTop: 20, flexDirection: "row", gap: 16, alignItems: "center", paddingVertical: 14, paddingHorizontal: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: 20 }}>
        <Jar level={level} stars={stars} />
        <View style={{ flex: 1 }}>
          <Eyebrow>Saving up for</Eyebrow>
          <T size={23} weight="bold" style={{ lineHeight: 26, marginTop: 4 }}>{cur?.reward || "Pick a reward"}</T>
          <T size={14} style={{ marginTop: 8 }}><T size={14} weight="semibold">{stars}</T> of {goal} stars this week</T>
          <T size={15} weight="semibold" color={c.roseInk}>{cheer}</T>
          <T size={12.5} muted style={{ textDecorationLine: "underline", marginTop: 2 }} onPress={() => cur && setRewardFor(cur)}>Change reward</T>
        </View>
      </View>

      <ChoreSheet value={edit} members={people} onClose={() => setEdit(null)}
        onSave={v => { const { id, ...d } = v; save(fam.set("chores", id || null, { ...(id ? fam.get("chores", id) : {}), ...d })); setEdit(null); }}
        onDelete={v => { remove(v as Chore); setEdit(null); }} />
      <RewardSheet member={rewardFor} onClose={() => setRewardFor(null)}
        onSave={(m, reward, g) => { save(fam.merge("members", m.id, { reward, goal: g })); setRewardFor(null); }} />
    </Page>
  );
}

function Stamp({ kind, label, onPress }: { kind: "off" | "done" | "later" | "today" | "miss"; label: string; onPress: () => void }) {
  const c = useColors(), box = { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" } as const;
  if (kind === "off") return <View style={box} accessibilityLabel="Not scheduled"><T color={c.faint}>·</T></View>;
  if (kind === "later") return <View style={[box, { borderWidth: 1.5, borderColor: c.line }]} accessibilityLabel="Upcoming" />;
  const tap = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(); };
  if (kind === "done") return <Pressable onPress={tap} accessibilityRole="button" accessibilityLabel={label + ": done"} style={[box, { backgroundColor: c.rose, borderWidth: 3, borderColor: "rgba(255,255,255,0.3)" }]}><Ico n="star" s={16} sw={2} color="#fff" /></Pressable>;
  if (kind === "today") return <Pressable onPress={tap} accessibilityRole="button" accessibilityLabel={label + ": tap when done"} style={[box, { borderWidth: 2, borderStyle: "dashed", borderColor: c.rose }]}><T size={10} weight="bold" color={c.roseInk}>today</T></Pressable>;
  return <Pressable onPress={tap} accessibilityRole="button" accessibilityLabel={label + ": missed"} style={[box, { backgroundColor: c.line, opacity: 0.55 }]} />;
}

function Jar({ level, stars }: { level: number; stars: number }) {
  const c = useColors(), top = 112 - level * 92;
  const dots = [...Array(Math.min(stars, 12))].map((_, i) => `<circle cx="${22 + (i * 17) % 56}" cy="${104 - Math.floor(i / 4) * 12}" r="4.5" fill="#fff" opacity=".55"/>`).join("");
  const xml = `<svg viewBox="0 0 96 118"><rect x="22" y="2" width="52" height="12" rx="4" fill="${c.ink}"/>` +
    `<path d="M18 16 H78 Q86 16 86 26 V104 Q86 114 76 114 H20 Q10 114 10 104 V26 Q10 16 18 16Z" fill="${c.surface}" stroke="${c.ink}" stroke-width="2.5"/>` +
    (level > 0 ? `<path d="M12 ${top} Q30 ${top - 6} 48 ${top} T84 ${top - 2} V104 Q84 112 76 112 H20 Q12 112 12 104Z" fill="${c.rose}" opacity=".85"/>` : "") + dots + `</svg>`;
  return <SvgXml xml={xml} width={92} height={114} accessible={false} />;
}

function ChoreSheet({ value, members, onClose, onSave, onDelete }: {
  value: Partial<Chore> | null; members: Member[]; onClose: () => void; onSave: (v: Partial<Chore>) => void; onDelete: (v: Partial<Chore>) => void;
}) {
  const [title, setTitle] = useState(""), [member, setMember] = useState(""), [days, setDays] = useState<number[]>([]);
  const [ask, setAsk] = useState(false), [err, setErr] = useState<string | null>(null);
  const c = useColors();
  const [seen, setSeen] = useState<Partial<Chore> | null>(null);
  if (value !== seen) { setSeen(value); setTitle(value?.title || ""); setMember(value?.member || members[0]?.id || ""); setDays(value?.days?.length ? value.days : [0, 1, 2, 3, 4, 5, 6]); setErr(null); }
  return (
    <Sheet open={!!value} onClose={onClose} title={value?.id ? "Edit chore" : "New chore"}>
      <Field label="Chore" placeholder="Feed the dog" value={title} onChangeText={setTitle} autoFocus={!value?.id} />
      <MemberPicker members={members} value={member} onChange={setMember} everyone={false} />
      <DayPicker value={days} onChange={setDays} />
      {err ? <T size={14} color={c.danger}>{err}</T> : null}
      <Button label={value?.id ? "Save" : "Add chore"} onPress={() => {
        if (!title.trim()) return setErr("Give the chore a name.");
        if (!days.length) return setErr("Pick at least one day.");
        onSave({ ...value, title: title.trim(), member, days });
      }} />
      {value?.id ? <Button label="Delete chore" kind="quiet" onPress={() => setAsk(true)} /> : null}
      <Confirm open={ask} title={`Delete “${title}”?`} body="It's removed for everyone in the family. You can undo right after." yes="Delete chore"
        onYes={() => onDelete(value!)} onClose={() => setAsk(false)} />
    </Sheet>
  );
}

function RewardSheet({ member, onClose, onSave }: { member: Member | null; onClose: () => void; onSave: (m: Member, reward: string, goal: number) => void }) {
  const [reward, setReward] = useState(""), [goal, setGoal] = useState("");
  const [seen, setSeen] = useState<Member | null>(null);
  if (member !== seen) { setSeen(member); setReward(member?.reward || ""); setGoal(String(member?.goal || DEFAULT_GOAL)); }
  return (
    <Sheet open={!!member} onClose={onClose} title={member ? `${member.name}'s reward` : ""}>
      <Field label="Saving up for" placeholder="Pick the Friday movie" value={reward} onChangeText={setReward} />
      <Field label="Stars needed each week" value={goal} onChangeText={setGoal} keyboardType="number-pad" />
      <Button label="Save" onPress={() => member && onSave(member, reward.trim(), Math.max(1, Math.min(99, parseInt(goal, 10) || DEFAULT_GOAL)))} />
    </Sheet>
  );
}
