import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useBlogAuth } from "./AuthState";
export function Login() {
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const client = useQueryClient();
  const { user } = useBlogAuth();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    try {
      if (forgot) {
        const r = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (r.error) throw r.error;
        setMessage(
          "Se houver uma conta autorizada com esse e-mail, você receberá um link de recuperação.",
        );
      } else {
        const r = await supabase.auth.signInWithPassword({
          email,
          password: String(form.get("password") ?? ""),
        });
        if (r.error) throw r.error;
        client.clear();
        await navigate({ to: "/blog/painel" });
      }
    } catch {
      setMessage("Não foi possível continuar. Confira seus dados e tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="blog-theme min-h-screen bg-muted px-6 py-12 flex flex-col items-center justify-center">
      <Link to="/blog">
        <img
          src="https://i.imgur.com/FtUHZap.png"
          alt="AeroSync Consultoria"
          className="h-28 mb-8"
        />
      </Link>
      <div className="bg-card border border-border rounded-md w-full max-w-md p-8">
        <LockKeyhole className="text-brand-orange h-8 w-8" />
        <h1 className="font-display text-3xl mt-5">
          {forgot ? "Recuperar acesso" : "Área editorial"}
        </h1>
        {user && !forgot ? (
          <div className="mt-6">
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <Button asChild className="w-full mt-5">
              <Link to="/blog/painel">Abrir painel</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="mt-6 space-y-5">
            <label className="blog-field">
              E-mail
              <input name="email" type="email" required autoComplete="email" />
            </label>
            {!forgot && (
              <label className="blog-field">
                Senha
                <input name="password" type="password" required autoComplete="current-password" />
              </label>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Aguarde…" : forgot ? "Enviar link de recuperação" : "Entrar"}
            </Button>
          </form>
        )}
        {message && (
          <p role="status" className="mt-5 text-sm">
            {message}
          </p>
        )}
        <Button
          variant="link"
          className="px-0 mt-4"
          onClick={() => {
            setForgot(!forgot);
            setMessage("");
          }}
        >
          {forgot ? "Voltar ao login" : "Esqueci minha senha"}
        </Button>
      </div>
      <Button asChild variant="ghost" className="mt-6">
        <Link to="/blog">
          <ArrowLeft /> Voltar ao blog
        </Link>
      </Button>
    </div>
  );
}
