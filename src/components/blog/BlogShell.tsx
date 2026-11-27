import type { ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
export function BlogShell({ children }: { children: ReactNode }) {
  return (
    <div className="blog-theme min-h-screen bg-background text-foreground">
      <Navbar />
      {children}
      <Footer />
    </div>
  );
}
export function BlogError({ error }: { error: unknown }) {
  const router = useRouter();
  return (
    <div className="blog-theme max-w-3xl mx-auto py-24 px-6">
      <h1 className="font-display text-3xl">Não foi possível carregar esta página</h1>
      <p role="alert" className="my-6">
        {error instanceof Error ? error.message : "Não foi possível continuar. Tente novamente."}
      </p>
      <Button onClick={() => void router.invalidate()}>Tentar novamente</Button>
      <Button asChild variant="outline" className="ml-3">
        <Link to="/blog">Voltar ao blog</Link>
      </Button>
    </div>
  );
}
export function BlogNotFound() {
  return (
    <BlogShell>
      <main className="max-w-3xl mx-auto py-24 px-6">
        <h1 className="font-display text-4xl">Artigo indisponível</h1>
        <p className="my-6">Esta publicação não foi encontrada.</p>
        <Button asChild>
          <Link to="/blog">Voltar ao blog</Link>
        </Button>
      </main>
    </BlogShell>
  );
}
