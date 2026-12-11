import { Section } from "@/ui/Section";
import Calendar from "../calendar";
import Lists from "../lists";
import Meals from "../meals";
import Trips from "../trips/index";

export default function Plan() {
  return <Section group="plan" screens={{ calendar: Calendar, lists: Lists, meals: Meals, trips: Trips }} />;
}
