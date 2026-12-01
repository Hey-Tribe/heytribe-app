// Public settings, shared with the web app through @heytribe/shared (packages/shared/src/constants.ts).
// The publishable key is safe in the app: row level security protects every family's data.
export {
  SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY as SUPABASE_KEY, SITE, TERMS_VERSION, PRIVACY_VERSION, SAMPLE, SAMPLE_BASE,
} from "@heytribe/shared/constants";
