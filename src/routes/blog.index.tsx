import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Search, ArrowUpRight, BookOpen, Clock, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlogShell, BlogError, BlogNotFound } from "@/components/blog/BlogShell";
import { imageUrl } from "@/components/blog/ArticleContent";
import { blogQuery } from "@/lib/blog/queries";
import { useBlogAuth } from "@/components/blog/AuthState";
import { blogHead } from "@/lib/blog/head";
const searchSchema = z.object({
  q: z.string().max(150).optional().default(""),
  category: z.string().optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
});
export const Route = createFileRoute("/blog/")({
  validateSearch: (
    input: Record<string, unknown>,
  ): { q?: string; category?: string; page?: number } => searchSchema.parse(input),
  loaderDeps: ({ search }) => ({
    q: search.q ?? "",
    category: search.category ?? "",
    page: search.page ?? 1,
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(blogQuery(deps)),
  head: () =>
    blogHead(
      "Blog AeroSync — Conhecimento que fortalece a aviação",
      "Artigos técnicos sobre segurança operacional, manutenção, qualidade e regulamentação aeronáutica.",
      "/blog",
    ),
  component: Blog,
  errorComponent: BlogError,
  notFoundComponent: BlogNotFound,
});
function Blog() {
  const search = Route.useSearch();
  const filters = { q: search.q ?? "", category: search.category ?? "", page: search.page ?? 1 };
  const { data } = useSuspenseQuery(blogQuery(filters));
  const navigate = useNavigate();
  const featured = data.featured;
  const { user } = useBlogAuth();
  function update(values: { q?: string; category?: string; page?: number }) {
    void navigate({ to: "/blog", search: { ...filters, ...values } });
  }
  return (
    <BlogShell>
      <main>
        <header className="max-w-7xl mx-auto px-6 md:px-8 pt-14 pb-12 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <span className="text-brand-orange text-sm font-semibold uppercase">
              AeroSync • Conhecimento aeronáutico
            </span>
            <Button asChild variant="ghost">
              <Link to={user ? "/blog/painel" : "/blog/login"}>
                {user ? "Meu painel" : "Área editorial"} <ArrowUpRight />
              </Link>
            </Button>
          </div>
          <h1 className="font-display text-4xl md:text-6xl max-w-4xl leading-tight">
            Conhecimento que <span className="text-brand-orange">fortalece a aviação</span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mt-6 text-lg leading-relaxed">
            Perspectivas técnicas, análises e atualizações para uma aviação mais segura, eficiente e
            em conformidade.
          </p>
        </header>
        {featured && !filters.q && !filters.category && filters.page === 1 && (
          <section className="max-w-7xl mx-auto px-6 md:px-8 py-12 grid md:grid-cols-2 gap-8 items-center">
            <Link to="/blog/$slug" params={{ slug: featured.slug }}>
              <img
                src={imageUrl(featured.cover_path)}
                alt={featured.cover_alt}
                className="aspect-[16/10] w-full object-cover rounded-md"
              />
            </Link>
            <div>
              <span className="text-brand-orange text-xs font-semibold uppercase">
                Em destaque · {featured.blog_categories?.name}
              </span>
              <Link to="/blog/$slug" params={{ slug: featured.slug }}>
                <h2 className="font-display text-3xl md:text-4xl mt-4 leading-tight">
                  {featured.title}
                </h2>
              </Link>
              <p className="text-muted-foreground mt-5 leading-relaxed">{featured.excerpt}</p>
              <p className="text-sm mt-6">
                {featured.author_name} · {featured.reading_minutes} min de leitura
              </p>
              <Button asChild variant="link" className="px-0 mt-4">
                <Link to="/blog/$slug" params={{ slug: featured.slug }}>
                  Ler artigo <ArrowRight />
                </Link>
              </Button>
            </div>
          </section>
        )}
        <section className="max-w-7xl mx-auto px-6 md:px-8 py-12">
          <div className="flex flex-wrap justify-between items-center gap-5 mb-8">
            <h2 className="font-display text-3xl">Publicações</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                update({ q: String(form.get("q") ?? ""), page: 1 });
              }}
              className="flex border border-input rounded-md h-11 w-full sm:w-80"
            >
              <input
                aria-label="Pesquisar artigos"
                name="q"
                defaultValue={filters.q}
                placeholder="Pesquisar artigos"
                className="min-w-0 flex-1 bg-background px-3 outline-none"
              />
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                className="h-10 w-11"
                aria-label="Pesquisar"
              >
                <Search />
              </Button>
            </form>
          </div>
          <div className="flex flex-wrap gap-2 border-b border-border pb-7 mb-8">
            <Button
              variant={!filters.category ? "default" : "outline"}
              onClick={() => update({ category: "", page: 1 })}
            >
              Todos
            </Button>
            {data.categories.map((c) => (
              <Button
                key={c.id}
                variant={filters.category === c.id ? "default" : "outline"}
                className="text-xs h-auto min-h-9 whitespace-normal text-left"
                onClick={() => update({ category: c.id, page: 1 })}
              >
                {c.name}
              </Button>
            ))}
          </div>
          {data.posts.length === 0 ? (
            <div className="py-16 border-y border-border text-center">
              <BookOpen className="mx-auto h-10 w-10 text-brand-orange" />
              <h3 className="font-display text-2xl mt-5">
                {filters.q || filters.category
                  ? "Nenhum artigo encontrado"
                  : "Novas perspectivas, em breve"}
              </h3>
              <p className="text-muted-foreground mt-3">
                {filters.q || filters.category
                  ? "Experimente outra busca ou categoria."
                  : "As próximas publicações da AeroSync estarão disponíveis aqui."}
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {data.posts.map((p) => (
                <article key={p.id} className="min-w-0">
                  <Link to="/blog/$slug" params={{ slug: p.slug }}>
                    <img
                      src={imageUrl(p.cover_path)}
                      alt={p.cover_alt}
                      loading="lazy"
                      className="aspect-[16/10] object-cover w-full rounded-md"
                    />
                  </Link>
                  <p className="text-brand-orange text-xs font-semibold uppercase mt-5">
                    {p.blog_categories?.name}
                  </p>
                  <Link to="/blog/$slug" params={{ slug: p.slug }}>
                    <h3 className="font-display text-2xl mt-3 leading-snug">{p.title}</h3>
                  </Link>
                  <p className="text-muted-foreground text-sm mt-3 leading-relaxed">{p.excerpt}</p>
                  <div className="text-xs mt-5 flex flex-wrap items-center gap-2">
                    <span>{p.author_name}</span>
                    <span>
                      ·{" "}
                      {new Date(p.publish_at ?? "").toLocaleDateString("pt-BR", {
                        timeZone: "UTC",
                      })}
                    </span>
                    <Clock size={13} />
                    <span>{p.reading_minutes} min</span>
                  </div>
                </article>
              ))}
            </div>
          )}
          {data.total > 9 && (
            <div className="flex justify-center items-center gap-5 mt-12">
              <Button
                variant="outline"
                size="icon"
                aria-label="Página anterior"
                disabled={filters.page === 1}
                onClick={() => update({ page: filters.page - 1 })}
              >
                <ArrowLeft />
              </Button>
              <span className="text-sm">
                {filters.page} / {Math.ceil(data.total / 9)}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Próxima página"
                disabled={filters.page * 9 >= data.total}
                onClick={() => update({ page: filters.page + 1 })}
              >
                <ArrowRight />
              </Button>
            </div>
          )}
        </section>
        {data.recent.length > 0 && (
          <section className="bg-muted py-12">
            <div className="max-w-7xl mx-auto px-6 md:px-8">
              <h2 className="font-display text-3xl mb-6">Artigos recentes</h2>
              <div className="grid md:grid-cols-2 gap-6">
                {data.recent.map((p) => (
                  <Link
                    key={p.slug}
                    to="/blog/$slug"
                    params={{ slug: p.slug }}
                    className="flex justify-between gap-4 border-b border-border py-4"
                  >
                    <span>{p.title}</span>
                    <ArrowUpRight className="shrink-0 text-brand-orange" />
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
        <section className="border-t border-border py-16">
          <div className="max-w-7xl mx-auto px-6 md:px-8 flex flex-wrap items-center justify-between gap-8">
            <div>
              <span className="text-brand-orange text-sm">DA INFORMAÇÃO À PRÁTICA</span>
              <h2 className="font-display text-3xl mt-3">Sua operação em boas mãos.</h2>
              <p className="text-muted-foreground mt-3">
                Assessoria técnica para decisões seguras e conformidade regulatória.
              </p>
            </div>
            <Button asChild size="lg">
              <Link to="/servicos">
                Conheça nossos serviços <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </BlogShell>
  );
}
