import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { UserPlus, KeyRound, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditorialShell } from "@/components/blog/EditorialShell";
import { BlogError, BlogNotFound } from "@/components/blog/BlogShell";
import { membersQuery } from "@/lib/blog/queries";
import { manageMember } from "@/lib/blog/blog.functions";
import { blogHead } from "@/lib/blog/head";
export const Route = createFileRoute("/_authenticated/blog/usuarios")({
  loader: ({ context }) => context.queryClient.ensureQueryData(membersQuery),
  head: () =>
    blogHead(
      "Colaboradores — AeroSync",
      "Gerenciamento seguro de acessos editoriais.",
      "/blog/usuarios",
      true,
    ),
  component: Members,
  errorComponent: BlogError,
  notFoundComponent: BlogNotFound,
});
function Members() {
  const { data } = useSuspenseQuery(membersQuery);
  const manage = useServerFn(manageMember);
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<"invite" | "create">("invite");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<string | null>(null);
  async function run(input: Parameters<typeof manage>[0]["data"]) {
    setBusy(true);
    setMessage("");
    try {
      await manage({ data: input });
      setMessage(input.action === "invite" ? "Convite enviado por e-mail." : "Acesso atualizado.");
      setAdding(false);
      setReset(null);
      await client.invalidateQueries({ queryKey: ["blog-members"] });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível continuar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <EditorialShell admin>
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="font-display text-4xl">Colaboradores</h1>
        <Button onClick={() => setAdding(!adding)}>
          <UserPlus /> Adicionar colaborador
        </Button>
      </div>
      {message && (
        <p role="status" className="my-6">
          {message}
        </p>
      )}
      {adding && (
        <section className="border-y border-border my-8 py-6">
          <div className="flex gap-2 mb-5">
            <Button
              variant={mode === "invite" ? "default" : "outline"}
              onClick={() => setMode("invite")}
            >
              Convidar por e-mail
            </Button>
            <Button
              variant={mode === "create" ? "default" : "outline"}
              onClick={() => setMode("create")}
            >
              Criar com senha
            </Button>
          </div>
          <form
            className="grid md:grid-cols-3 gap-5 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run({
                action: mode,
                email: String(f.get("email") ?? ""),
                role: f.get("role") === "admin" ? "admin" : "author",
                ...(mode === "create" ? { password: String(f.get("password") ?? "") } : {}),
              });
            }}
          >
            <label className="blog-field">
              E-mail
              <input name="email" type="email" required autoComplete="off" />
            </label>
            <label className="blog-field">
              Permissão
              <select name="role">
                <option value="author">Autor / Colaborador</option>
                <option value="admin">Administrador</option>
              </select>
            </label>
            {mode === "create" && (
              <label className="blog-field">
                Senha inicial
                <input
                  name="password"
                  type="password"
                  minLength={12}
                  required
                  autoComplete="new-password"
                />
              </label>
            )}
            <Button type="submit" disabled={busy}>
              <Check /> {mode === "invite" ? "Enviar convite" : "Criar acesso"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              <X /> Cancelar
            </Button>
          </form>
        </section>
      )}
      {reset && (
        <form
          className="bg-muted border-l-4 border-brand-orange p-5 my-6 flex flex-wrap gap-4 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run({ action: "reset", id: reset, password: String(f.get("password") ?? "") });
          }}
        >
          <label className="blog-field flex-1">
            Nova senha
            <input
              name="password"
              type="password"
              minLength={12}
              required
              autoComplete="new-password"
            />
          </label>
          <Button type="submit" disabled={busy}>
            Redefinir senha
          </Button>
          <Button type="button" variant="outline" onClick={() => setReset(null)}>
            Cancelar
          </Button>
        </form>
      )}
      <div className="mt-8">
        {data.users.map((u) => (
          <div
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-5 border-b border-border py-6"
          >
            <div className="min-w-0">
              <p className="font-semibold break-all">
                {u.email}
                {u.id === data.userId ? " (você)" : ""}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                {u.active ? "Acesso ativo" : "Acesso desativado"}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <select
                aria-label={`Permissão de ${u.email}`}
                value={u.role}
                className="border border-input bg-background rounded-md px-3 py-2 text-sm"
                disabled={busy || u.id === data.userId}
                onChange={(e) =>
                  void run({
                    action: "access",
                    id: u.id,
                    role: e.target.value === "admin" ? "admin" : "author",
                    active: u.active,
                  })
                }
              >
                {u.role === "none" && <option value="none">Sem permissão</option>}
                <option value="author">Autor / Colaborador</option>
                <option value="admin">Administrador</option>
              </select>
              <Button
                variant="outline"
                disabled={busy || u.id === data.userId}
                onClick={() =>
                  void run({
                    action: "access",
                    id: u.id,
                    role: u.role === "admin" ? "admin" : "author",
                    active: !u.active,
                  })
                }
              >
                {u.active ? "Desativar" : "Ativar"}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Redefinir senha"
                aria-label={`Redefinir senha de ${u.email}`}
                disabled={busy || u.id === data.userId}
                onClick={() => setReset(u.id)}
              >
                <KeyRound />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </EditorialShell>
  );
}
