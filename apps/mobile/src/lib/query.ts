// Shared database calls (@heytribe/api) over the phone's Supabase client, and the TanStack Query client.
// Same query keys as the web app.
import { QueryClient } from "@tanstack/react-query";
import { createApi } from "@heytribe/api";
import { supabase } from "./supabase";

export const api = createApi(supabase as any);
export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
export { keys, queries } from "@heytribe/api";
