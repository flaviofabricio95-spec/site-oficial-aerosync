import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { blogHead } from "@/lib/blog/head";
export const Route = createFileRoute("/reset-password")({
  head: () =>
    blogHead(
      "Definir senha — AeroSync",
      "Recupere seu acesso editorial com segurança.",
      "/reset-password",
      true,
    ),
  component: Reset,
});
function Reset() {
  const [valid, setValid] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const type = hash.get("type");
    void supabase.auth
      .getUser()
      .then(({ data }) =>
        setValid(Boolean(data.user) && (type === "recovery" || type === "invite" || type === null)),
      );
  }, []);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    if (password !== f.get("confirm")) {
      setMessage("As senhas precisam ser iguais.");
      return;
    }
    setBusy(true);
    const r = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (r.error) setMessage("Não foi possível definir a senha. Solicite um novo link.");
    else {
      setDone(true);
      setMessage("Senha definida com sucesso.");
    }
  }
  return (
    <div className="blog-theme min-h-screen flex justify-center items-center bg-muted px-6">
      <section className="max-w-md w-full bg-card border border-border p-8 rounded-md">
        <h1 className="font-display text-3xl">Definir nova senha</h1>
        {valid && !done ? (
          <form onSubmit={(e) => void save(e)} className="space-y-5 mt-6">
            <label className="blog-field">
              Nova senha
              <input
                type="password"
                name="password"
                required
                minLength={12}
                autoComplete="new-password"
              />
            </label>
            <label className="blog-field">
              Confirmar senha
              <input
                type="password"
                name="confirm"
                required
                minLength={12}
                autoComplete="new-password"
              />
            </label>
            <Button type="submit" disabled={busy}>
              Salvar senha
            </Button>
          </form>
        ) : (
          !done && (
            <p className="mt-6 text-sm">
              Abra o link de convite ou recuperação recebido por e-mail para definir sua senha.
            </p>
          )
        )}
        {message && (
          <p role="status" className="mt-5">
            {message}
          </p>
        )}
        <Button asChild variant="link" className="px-0 mt-5">
          <Link to="/blog/login">Voltar ao acesso editorial</Link>
        </Button>
      </section>
    </div>
  );
}
