// CareerNexus Supabase client
// The publishable key is designed for browser use.
// Keep Row Level Security (RLS) enabled on every exposed table.
// NEVER put a service_role key or database password in this file.

(() => {
  const SUPABASE_URL = "https://khhduxcgsfpmorshruco.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_vQJazqzfEbt73HMpC8kQxA_kNiGxGk_";

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase library did not load. Check the Supabase CDN script tag.");
    return;
  }

  if (!window.cnSupabase) {
    window.cnSupabase = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }
})();