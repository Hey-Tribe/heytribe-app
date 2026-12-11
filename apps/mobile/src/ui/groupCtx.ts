import { createContext, useContext } from "react";
/** Set by a section tab (Plan, Kids, Home) around the screen it shows: Page draws the bar, Screen drops its back link. */
export const GroupCtx = createContext<React.ReactNode | null>(null);
export const useGroupBar = () => useContext(GroupCtx);
