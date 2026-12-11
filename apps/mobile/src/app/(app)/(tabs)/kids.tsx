import { Section } from "@/ui/Section";
import Chores from "../chores";
import Routines from "../routines";
import School from "../school";
import Baby from "../baby";

export default function Kids() {
  return <Section group="kids" screens={{ chores: Chores, routines: Routines, school: School, baby: Baby }} />;
}
