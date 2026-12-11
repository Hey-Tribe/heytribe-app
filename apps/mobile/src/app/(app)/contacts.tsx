// Contacts: everyone the family calls, grouped by role, each number one tap to copy (the web app's Contacts).
import { useCol } from "@/lib/store";
import { ROLES } from "@/lib/entities";
import { memberName } from "@/lib/family";
import type { Contact, Member } from "@/lib/types";
import { EntList } from "@/ui/EntList";
import { PhoneCopy } from "@/ui/web";

export default function Contacts() {
  const members = useCol<Member>("members");
  return (
    <EntList<Contact> title="Contacts" kind="contact" col="contacts" add="Add a contact" filter={x => !!x.name}
      empty={{ title: "nobody saved yet", body: "Add the pediatrician, the school office, grandparents and your go-to sitter. Emergency contacts show up on the sitter sheet." }}
      groups={list => ROLES.map(([key, name]) => ({ title: name, items: list.filter(x => (x.role || "other") === key).sort((a, b) => a.name.localeCompare(b.name)) }))}
      row={x => ({
        title: x.name,
        sub: [x.member && x.member !== "all" ? memberName(members, x.member) : "", x.note].filter(Boolean).join(" · ") || undefined,
        right: x.phone ? <PhoneCopy phone={x.phone} name={x.name} /> : null,
      })} />
  );
}
