import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
export function publicClient(envUrl?: string, envKey?: string) {
  // Published workers may not expose SUPABASE_* at runtime; fall back to the build-time public config.
  const url = envUrl || import.meta.env["VITE_SUPABASE_URL"];
  const key = envKey || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Configuração do backend indisponível.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
