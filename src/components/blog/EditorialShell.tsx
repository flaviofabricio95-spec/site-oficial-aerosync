import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, FileText, Tags, Users, ArrowUpRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
export function EditorialShell({
  children,
  admin = false,
  beforeSignOut,
}: {
  children: ReactNode;
  admin?: boolean;
  beforeSignOut?: () => Promise<boolean>;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  async function logout() {
    if (beforeSignOut && !(await beforeSignOut())) return;
    await client.cancelQueries();
    client.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="blog-theme bg-background min-h-screen text-foreground">
      <header className="border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap justify-between items-center gap-4">
          <Link to="/blog">
            <img src="https://i.imgur.com/FtUHZap.png" alt="AeroSync" className="h-16" />
          </Link>
          <div className="flex gap-2">
            <Button asChild variant="ghost">
              <Link to="/blog">
                Ver blog <ArrowUpRight />
              </Link>
            </Button>
            <Button variant="outline" onClick={() => void logout()}>
              <LogOut /> Sair
            </Button>
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-6 flex flex-wrap gap-2 pb-4">
          <Button asChild variant="ghost">
            <Link to="/blog/painel">
              <FileText /> Artigos
            </Link>
          </Button>
          {admin && (
            <>
              <Button asChild variant="ghost">
                <Link to="/blog/categorias">
                  <Tags /> Categorias
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link to="/blog/usuarios">
                  <Users /> Colaboradores
                </Link>
              </Button>
            </>
          )}
        </nav>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-10">{children}</main>
    </div>
  );
}
