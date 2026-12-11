import { Section } from "@/ui/Section";
import Home from "../home";
import Health from "../health";
import Docs from "../docs";
import Contacts from "../contacts";
import Sitter from "../sitter";

export default function House() {
  return <Section group="house" screens={{ home: Home, health: Health, docs: Docs, contacts: Contacts, sitter: Sitter }} />;
}
