import { useState } from "react";
import { track } from "@/lib/telemetry";
import { Pressable, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { useSession } from "@/lib/session";
import { SAMPLE, SITE } from "@/lib/config";
import { sortMembers } from "@/lib/family";
import type { Member } from "@/lib/types";
import { Button, Choice, Confirm, Field, Sheet, T, useToast } from "@/ui/kit";
import * as Clipboard from "expo-clipboard";
import { Face } from "@/ui/art";
import { Eyebrow, GhostBtn, IconBtn, Paper, PRows, SecHead, Tag } from "@/ui/web";
import { router } from "expo-router";
import { Screen } from "@/ui/Screen";
import { useSave } from "@/ui/useSave";
import { MEMBER, MEMBER_COLORS, useColors } from "@/ui/theme";

export default function Family() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const { me, setMe, code } = useSession();
  const members = sortMembers(useCol<Member>("members"));
  const [edit, setEdit] = useState<Partial<Member> | null>(null);
  const [rename, setRename] = useState<string | null>(null);
  const name = fam.tribe?.name || "Your family";


  const kids = members.filter(m => m.style === "kid");
  const copyInvite = async () => { track("invite_sent", { method: "copy" }); await Clipboard.setStringAsync(`Join our family on HeyTribe. Open ${SITE}/app/ and use the invite code ${code}.`); toast({ text: "Invite copied" }); };

  return (
    <Screen title="Your tribe" backLabel="Today">
      <Paper style={{ padding: 20, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <T size={26} weight="bold" style={{ flex: 1 }}>{name}</T>
          {code !== SAMPLE ? <T size={12.5} weight="semibold" color={c.sageInk} onPress={() => setRename(name)}>Rename</T> : null}
        </View>
        <Eyebrow>Invite code</Eyebrow>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <T size={40} weight="bold" style={{ letterSpacing: 1, lineHeight: 46 }}>{code}</T>
          <GhostBtn icon="copy" label="Copy invite" onPress={copyInvite} />
        </View>
        <T size={14} muted style={{ lineHeight: 20 }}>Anyone with this code can join and see your tribe, so share it only with family, grandparents or your sitter. They open HeyTribe, tap <T size={14} weight="bold">Join with an invite code</T> and type it in.</T>
      </Paper>

      <SecHead label="People" action="Add someone" onAction={() => setEdit({ color: MEMBER_COLORS[members.length % MEMBER_COLORS.length], order: members.length })} />
      <PRows>{members.length ? members.map(m => (
        <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }}>
          <Face m={m} size={40} />
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}><T weight="medium">{m.name}</T>{m.style === "kid" || m.style === "baby" ? <Tag tone="muted">{m.style}</Tag> : null}</View>
          {m.id === me ? <T size={15} weight="semibold" color={c.sageInk}>That&apos;s you</T>
            : <Pressable onPress={() => setMe(m.id).catch(() => toast({ text: "That didn't save. Try again." }))} accessibilityRole="button"
              style={{ borderWidth: 1.5, borderColor: c.line, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14, backgroundColor: c.surface }}><T size={14} weight="medium">That&apos;s me</T></Pressable>}
          <IconBtn icon="fwd" label={"Edit " + m.name} size={36} onPress={() => setEdit(m)} />
        </View>
      )) : <T size={14} muted style={{ paddingVertical: 14 }}>Add each person in your family, kids and babies too.</T>}</PRows>

      {kids.length ? <>
        <SecHead label="Kid view" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{kids.map(k => (
          <Pressable key={k.id} onPress={() => router.push({ pathname: "/kid/[id]", params: { id: k.id } })} accessibilityRole="button"
            style={{ flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1.5, borderColor: c.line, borderRadius: 999, paddingVertical: 3, paddingLeft: 3, paddingRight: 13, backgroundColor: c.surface }}>
            <Face m={k} size={28} /><T size={14} weight="medium">Open {k.name}&apos;s view</T>
          </Pressable>
        ))}</View>
        <T size={12.5} muted style={{ marginTop: 8 }}>A big, simple screen with their routines and chores. Hand them the phone or leave it on a tablet.</T>
      </> : null}

      <SecHead label="Account, Premium and help" />
      <GhostBtn icon="gear" label="Settings" onPress={() => router.push("/settings")} />

      <MemberSheet value={edit} isMe={!!edit?.id && edit.id === me} onClose={() => setEdit(null)} c={c}
        onSave={v => { const { id, ...d } = v; save(fam.set("members", id || null, { ...(id ? fam.get("members", id) : {}), ...d })); setEdit(null); }}
        onMe={v => { setMe(v.id!).catch(() => toast({ text: "That didn't save. Try again." })); setEdit(null); }}
        onDelete={v => { const was = fam.get<Member>("members", v.id!); save(fam.remove("members", v.id!)); setEdit(null); if (was) toast({ text: `${was.name} removed`, undo: () => save(fam.set("members", was.id, was)) }); }} />
      <Sheet open={rename !== null} onClose={() => setRename(null)} title="Family name">
        <Field label="Name" value={rename || ""} onChangeText={setRename} maxLength={40} autoFocus />
        <Button label="Save" onPress={() => { const n = (rename || "").trim(); if (n) save(fam.renameTribe(n)); setRename(null); }} />
      </Sheet>
    </Screen>
  );
}

function MemberSheet({ value, isMe, onClose, onSave, onDelete, onMe, c }: {
  value: Partial<Member> | null; isMe: boolean; c: ReturnType<typeof useColors>;
  onClose: () => void; onSave: (v: Partial<Member>) => void; onDelete: (v: Partial<Member>) => void; onMe: (v: Partial<Member>) => void;
}) {
  const [v, setV] = useState<Partial<Member>>({});
  const [seen, setSeen] = useState<Partial<Member> | null>(null);
  const [ask, setAsk] = useState(false), [err, setErr] = useState<string | null>(null);
  if (value !== seen) { setSeen(value); setV(value || {}); setErr(null); }
  return (
    <Sheet open={!!value} onClose={onClose} title={value?.id ? "Edit person" : "Add a person"}>
      <Field label="Name" placeholder="Maya" value={v.name || ""} onChangeText={t => setV(o => ({ ...o, name: t }))} maxLength={30} autoFocus={!value?.id} />
      <View style={{ gap: 6 }}>
        <T size={13} weight="medium" muted>Color</T>
        <View style={{ flexDirection: "row", gap: 12 }} accessibilityRole="radiogroup">
          {MEMBER_COLORS.map(col => (
            <Pressable key={col} onPress={() => setV(o => ({ ...o, color: col }))} accessibilityRole="radio" accessibilityLabel={col} accessibilityState={{ checked: v.color === col }}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: MEMBER.dot[col], borderWidth: 3, borderColor: v.color === col ? c.ink : "transparent" }} />
          ))}
        </View>
      </View>
      <Choice label="Look" items={[{ key: "short", label: "Short hair" }, { key: "long", label: "Long hair" }, { key: "kid", label: "Kid" }, { key: "baby", label: "Baby" }]}
        value={(v.style || "short") as string} onChange={st => setV(o => ({ ...o, style: st }))} />
      {err ? <T size={14} color={c.danger}>{err}</T> : null}
      <Button label={value?.id ? "Save" : "Add person"} onPress={() => { if (!v.name?.trim()) return setErr("Add a name."); onSave({ ...v, name: v.name.trim() }); }} />
      {value?.id && !isMe && v.style !== "baby" && v.style !== "kid" ? <Button label="This is me" kind="secondary" onPress={() => onMe(value)} /> : null}
      {value?.id ? <Button label="Remove from family" kind="quiet" onPress={() => setAsk(true)} /> : null}
      <Confirm open={ask} title={`Remove ${v.name}?`} body="Their plans and chores stay, but won't show a name. You can undo right after." yes="Remove"
        onYes={() => onDelete(value!)} onClose={() => setAsk(false)} />
    </Sheet>
  );
}
