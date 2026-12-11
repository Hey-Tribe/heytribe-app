import { useCallback, useEffect, useState } from "react";
import { Pressable, Share, View } from "react-native";
import { useCol, useFamily } from "@/lib/store";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { usePremium } from "@/lib/premium";
import { memberName, sortMembers } from "@/lib/family";
import { fromHHMM } from "@/lib/entities";
import { fmtT, medActive } from "@/lib/today";
import { Face, Ico } from "@/ui/art";
import { EntSheet, type EntEdit } from "@/ui/EntSheet";
import { Empty, Eyebrow, IconBox, IconBtn, Paper, PhoneCopy, PRow, PRows, SecHead, useTone } from "@/ui/web";
import { useSession } from "@/lib/session";
import { supabase } from "@/lib/supabase";
import { SAMPLE, SITE } from "@/lib/config";
import { dayLabel, todayKey, ymd } from "@/lib/dates";
import type { Contact, Health, Med, Member, Routine, Sitter as SitterInfo } from "@/lib/types";
import { Button, Field, Pills, Sheet, T, useToast } from "@/ui/kit";
import { Screen } from "@/ui/Screen";
import { useSave } from "@/ui/useSave";
import { useColors } from "@/ui/theme";

const LENGTHS: [string, string][] = [["1", "Tonight"], ["2", "2 days"], ["7", "A week"], ["30", "A month"]];

// House notes for the sitter, and a private link that shows them the care sheet without an account.
export default function Sitter() {
  const fam = useFamily(), save = useSave(), toast = useToast(), c = useColors();
  const { code, session } = useSession();
  const { limited } = usePremium(), tone = useTone();
  const members = sortMembers(useCol<Member>("members"));
  const health = useCol<Health>("health"), meds = useCol<Med>("meds"), routines = useCol<Routine>("routines"), contacts = useCol<Contact>("contacts");
  const [share, setShare] = useState(false), [ent, setEnt] = useState<EntEdit>(null);
  const info = (fam.get<SitterInfo & { id: string }>("info", "sitter") || {}) as SitterInfo;
  const [link, setLink] = useState<{ token: string; expires_at: string } | null>(null);
  const [len, setLen] = useState("1"), [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<SitterInfo | null>(null);
  const sample = code === SAMPLE;
  const url = (t: string) => `${SITE}/sitter/?t=${t}`;

  const load = useCallback(async () => {
    if (sample) return;
    const r = await supabase.from("sitter_links").select("token, expires_at").eq("tribe_code", code!).maybeSingle();
    setLink(r.data && new Date(r.data.expires_at) > new Date() ? r.data : null);
  }, [code, sample]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const make = async () => {
    setBusy(true);
    const r = await supabase.rpc("make_sitter_link", { p_code: code!, p_days: Number(len) });
    setBusy(false);
    if (r.error) return toast({ text: "Couldn't make a link. Try again." });
    const token = (r.data as { token: string }).token;
    await load();
    Share.share({ message: `Here's our family care sheet: ${url(token)}` });
  };
  const stop = async () => {
    const r = await supabase.rpc("stop_sitter_link", { p_code: code! });
    if (r.error) return toast({ text: "Couldn't turn it off. Try again." });
    setLink(null); toast({ text: "Sitter link turned off" });
  };
  const notes: [keyof SitterInfo, string][] = [["address", "Address"], ["wifi", "Wi-Fi"], ["rules", "House rules"], ["notes", "Other notes"]];

  // the care sheet, built from the family the same way as the web app (sitterData / careText)
  const ks = members.filter(m => m.style === "kid" || m.style === "baby").map(m => ({
    m, allergies: health.filter(r => r.member === m.id && r.kind === "allergy"),
    meds: meds.filter(x => x.member === m.id && medActive(x, todayKey())),
    bed: routines.filter(r => r.member === m.id && /bed|night|sleep/i.test(r.name || "")).sort((x, y) => fromHHMM(x.time || "") - fromHHMM(y.time || "")),
  }));
  const em = contacts.filter(x => x.name && ["emergency", "doctor"].includes(x.role || "")).sort((x, y) => (x.role === "emergency" ? 0 : 1) - (y.role === "emergency" ? 0 : 1));
  const careText = () => {
    const L = [`HeyTribe care sheet: ${fam.tribe?.name || "our family"}`, ""];
    ks.forEach(({ m, allergies, meds: md, bed }) => {
      L.push(m.name.toUpperCase());
      if (allergies.length) L.push("Allergies: " + allergies.map(x => x.title + (x.note ? " (" + x.note + ")" : "")).join("; "));
      md.forEach(x => L.push(`Medicine: ${x.name}${x.dose ? " " + x.dose : ""} at ${(x.times || []).map(t => fmtT(fromHHMM(t))).join(", ")}`));
      bed.forEach(r => L.push(`${r.name}${r.time ? " at " + fmtT(fromHHMM(r.time)) : ""}: ${(r.steps || []).map(st => st.text).join(", ")}`));
      L.push("");
    });
    if (em.length) { L.push("CONTACTS"); em.forEach(x => L.push(`${x.name}${x.phone ? ": " + x.phone : ""}${x.note ? " (" + x.note + ")" : ""}`)); L.push(""); }
    if (info.address) L.push("Address: " + info.address);
    if (info.wifi) L.push("Wi-Fi: " + info.wifi);
    if (info.rules) L.push("House rules: " + info.rules);
    if (info.notes) L.push("Notes: " + info.notes);
    return L.join("\n").trim();
  };
  const copyCare = async () => {
    if (limited) { toast({ text: "Copying the whole care sheet in one tap is a Premium extra. The sitter link still shares it for free." }); router.push("/premium"); return; }
    await Clipboard.setStringAsync(careText()); toast({ text: "Care sheet copied" });
  };
  const infoRows = ([["Address", info.address], ["Wi-Fi", info.wifi], ["Rules", info.rules], ["Notes", info.notes]] as [string, string | undefined][]).filter(x => x[1]);

  return (
    <Screen title="Sitter sheet" sub="Everything a sitter or grandparent needs, built from your tribe."
      actions={<IconBtn icon="gear" label="Edit house info" onPress={() => setEdit({ ...info })} />}>
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        <BigBtn dark icon="copy" label="Copy care sheet" onPress={copyCare} />
        {!sample && session ? <BigBtn icon="link" label="Share a sitter link" onPress={() => setShare(true)} /> : null}
      </View>
      <View style={{ gap: 12, marginTop: 16 }}>
        {ks.length ? ks.map(({ m, allergies, meds: md, bed }) => (
          <Paper key={m.id} style={{ paddingVertical: 16, paddingHorizontal: 18 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Face m={m} size={44} /><T size={24} weight="bold">{m.name}</T></View>
            {allergies.length ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: tone.bg("rose") }}>
                <T weight="semibold" color={c.roseInk}>Allergic to</T>
                {allergies.map(x => <View key={x.id} style={{ borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9, backgroundColor: c.surface }}><T size={11.5} weight="semibold" color={c.roseInk}>{x.title}</T></View>)}
                {allergies.filter(x => x.note).map(x => <T key={"n" + x.id} size={12.5} color={c.roseInk} style={{ width: "100%" }}>{x.note}</T>)}
              </View>
            ) : null}
            {md.map(x => <View key={x.id} style={{ borderTopWidth: 1, borderTopColor: c.line, marginTop: 6 }}><PRow title={x.name + (x.dose ? " · " + x.dose : "")} left={<IconBox icon="pill" tone="blue" size={38} />}
              sub={(x.times || []).map(t => fmtT(fromHHMM(t))).join(", ") + (x.note ? " · " + x.note : "")} /></View>)}
            {bed.map(r => <View key={r.id} style={{ borderTopWidth: 1, borderTopColor: c.line, marginTop: 6 }}><PRow title={r.name + (r.time ? " at " + fmtT(fromHHMM(r.time)) : "")} left={<IconBox icon="moon" tone="olive" size={38} />}
              sub={(r.steps || []).map(st => st.text).join(" → ")} /></View>)}
            {!allergies.length && !md.length && !bed.length ? <T size={12.5} muted style={{ marginTop: 10 }}>No allergies, medicine or bedtime routine added yet.</T> : null}
          </Paper>
        )) : <Empty hand="" body="Add kids to your tribe to build their care sheet." />}
      </View>
      <SecHead label="Emergency and doctors" action="Add" onAction={() => setEnt({ kind: "contact", preset: { role: "emergency" } })} />
      <PRows>{em.length ? em.map(x => <PRow key={x.id} title={x.name} onPress={() => setEnt({ kind: "contact", rec: x })}
        sub={[x.member && x.member !== "all" ? memberName(members, x.member) : "", x.note].filter(Boolean).join(" · ") || undefined}
        right={x.phone ? <PhoneCopy phone={x.phone} name={x.name} /> : null} />) : <T size={14} muted style={{ paddingVertical: 14 }}>Add who to call: parents, grandparents, the pediatrician and poison control.</T>}</PRows>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 10 }}>
        <Eyebrow>House info</Eyebrow><T size={13} weight="semibold" color={c.sageInk} onPress={() => setEdit({ ...info })}>Edit</T>
      </View>
      <PRows>{infoRows.length ? infoRows.map(([l, v]) => (
        <View key={l} style={{ flexDirection: "row", alignItems: "flex-start", paddingVertical: 12 }}>
          <View style={{ width: 74, paddingTop: 3 }}><Eyebrow>{l}</Eyebrow></View><T style={{ flex: 1 }}>{v}</T>
        </View>
      )) : <T size={14} muted style={{ paddingVertical: 14 }}>Add the address, Wi-Fi, house rules and anything else a sitter should know.</T>}</PRows>

      <Sheet open={share} onClose={() => setShare(false)} title="Share a sitter link">
        <T muted>A private link that shows the care sheet: kids, allergies, medicine, bedtime routines, emergency contacts and these notes. No app or login needed. Health records, documents and everything else stay private.</T>
        {link ? <View style={{ gap: 8 }}>
          <T weight="semibold">Link is on until {dayLabel(ymd(new Date(link.expires_at)))}</T>
          <Button label="Share link" onPress={() => Share.share({ message: `Here's our family care sheet: ${url(link.token)}` })} />
          <Button label="Turn off" kind="quiet" onPress={stop} />
        </View> : null}
        <T size={13} weight="medium" muted>{link ? "Make a new link" : "How long should it work?"}</T>
        <Pills<string> items={LENGTHS.map(([k, l]) => ({ key: k, label: l }))} value={len} onChange={setLen} />
        <Button label={link ? "Make a new link" : "Make a link"} kind={link ? "secondary" : "primary"} busy={busy} onPress={make} />
      </Sheet>
      <EntSheet value={ent} onClose={() => setEnt(null)} />
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="House notes">
        {notes.map(([key, l]) => <Field key={key} label={l} value={edit?.[key] || ""} onChangeText={t => setEdit(o => ({ ...o, [key]: t }))} multiline={key === "rules" || key === "notes"} />)}
        <Button label="Save" onPress={() => {
          const out: SitterInfo = {}; notes.forEach(([key]) => { out[key] = (edit?.[key] || "").trim(); });
          save(fam.set("info", "sitter", out), "Saved"); setEdit(null);
        }} />
      </Sheet>
    </Screen>
  );
}

function BigBtn({ label, icon, onPress, dark }: { label: string; icon: string; onPress: () => void; dark?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexGrow: 1, minHeight: 46, borderRadius: 999, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 20,
      backgroundColor: dark ? c.ink : c.sageBtn }}>
      <Ico n={icon} s={18} color={dark ? c.bg : c.onSage} /><T size={15.5} weight="semibold" color={dark ? c.bg : c.onSage}>{label}</T>
    </Pressable>
  );
}
