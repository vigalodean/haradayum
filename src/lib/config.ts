/** Without Supabase settings the app runs in demo mode and saves to this browser only. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const DEMO = !SUPABASE_URL || !SUPABASE_KEY;
