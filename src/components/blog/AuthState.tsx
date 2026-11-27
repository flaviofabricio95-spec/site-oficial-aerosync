import { createContext, useContext, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
export const BlogAuthContext = createContext<{ user: User | null }>({ user: null });
export function BlogAuthProvider({ user, children }: { user: User | null; children: ReactNode }) {
  return <BlogAuthContext.Provider value={{ user }}>{children}</BlogAuthContext.Provider>;
}
export const useBlogAuth = () => useContext(BlogAuthContext);
