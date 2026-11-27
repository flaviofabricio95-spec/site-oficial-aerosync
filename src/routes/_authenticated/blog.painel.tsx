import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, ArrowLeft, ArrowRight, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EditorialShell } from "@/components/blog/EditorialShell";
import { BlogError, BlogNotFound } from "@/components/blog/BlogShell";
import { editorialQuery } from "@/lib/blog/queries";
import { createArticle } from "@/lib/blog/blog.functions";
import { blogHead } from "@/lib/blog/head";
import { STATUSES, isPublished } from "@/lib/blog/rules";
const defaults = {
  q: "",
  status: "",
  category: "",
  author: "",
  created: "",
  published: "",
  page: 1,
};
export const Route = createFileRoute("/_authenticated/blog/painel")({
  validateSearch: (
    s: Record<string, unknown>,
  ): {
    q?: string;
    status?: string;
    category?: string;
    author?: string;
    created?: string;
    published?: string;
    page?: number;
  } => ({
    q: typeof s["q"] === "string" ? s["q"] : "",
    status: typeof s["status"] === "string" ? s["status"] : "",
    category: typeof s["category"] === "string" ? s["category"] : "",
    author: typeof s["author"] === "string" ? s["author"] : "",
    created: typeof s["created"] === "string" ? s["created"] : "",
    published: typeof s["published"] === "string" ? s["published"] : "",
    page: Math.max(1, Number(s["page"]) || 1),
  }),
  loaderDeps: ({ search }) => ({ ...defaults, ...search }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(editorialQuery(deps)),
  head: () =>
    blogHead(
      "Painel editorial — AeroSync",
      "Gestão de artigos e revisão editorial.",
      "/blog/painel",
      true,
    ),
  component: Panel,
  errorComponent: BlogError,
  notFoundComponent: BlogNotFound,
});
function Panel() {
  const search = { ...defaults, ...Route.useSearch() };
  const { data } = useSuspenseQuery(editorialQuery(search));
  const navigate = useNavigate();
  const create = useServerFn(createArticle);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function add() {
    setBusy(true);
    try {
      const r = await create();
      await navigate({ to: "/blog/editor/$id", params: { id: r.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível criar.");
    } finally {
      setBusy(false);
    }
  }
  function filter(patch: Partial<typeof defaults>) {
    void navigate({ to: "/blog/painel", search: { ...search, page: 1, ...patch } });
  }
  return (
    <EditorialShell admin={data.role === "admin"}>
      <div className="flex flex-wrap justify-between gap-5 items-center">
        <div>
          <p className="text-brand-orange text-sm">AEROSYNC · EDITORIAL</p>
          <h1 className="font-display text-4xl mt-2">
            {data.role === "admin" ? "Visão geral" : "Meus artigos"}
          </h1>
        </div>
        <Button onClick={() => void add()} disabled={busy}>
          <Plus /> Novo artigo
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-5 text-destructive">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-8">
        {data.counts.map((c) => (
          <div key={c.status} className="border border-border rounded-md p-5">
            <p className="text-sm text-muted-foreground">
              {STATUSES[c.status as keyof typeof STATUSES]}
            </p>
            <p className="text-3xl font-semibold mt-2">{c.count}</p>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          filter({
            q: String(f.get("q") ?? ""),
            author: String(f.get("author") ?? ""),
            created: String(f.get("created") ?? ""),
            published: String(f.get("published") ?? ""),
          });
        }}
        className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 border-y border-border py-6 mb-7"
      >
        <label className="blog-field">
          Título
          <input name="q" defaultValue={search.q} />
        </label>
        <label className="blog-field">
          Autor
          <input name="author" defaultValue={search.author} />
        </label>
        <label className="blog-field">
          Categoria
          <select value={search.category} onChange={(e) => filter({ category: e.target.value })}>
            <option value="">Todas</option>
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="blog-field">
          Status
          <select value={search.status} onChange={(e) => filter({ status: e.target.value })}>
            <option value="">Todos</option>
            {Object.entries(STATUSES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="blog-field">
          Criado a partir de
          <input type="date" name="created" defaultValue={search.created} />
        </label>
        <label className="blog-field">
          Publicado a partir de
          <input type="date" name="published" defaultValue={search.published} />
        </label>
        <div className="self-end">
          <Button type="submit" variant="outline">
            <Search /> Filtrar
          </Button>
        </div>
      </form>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-4 pr-4">Artigo</th>
              <th className="pr-4">Autor</th>
              <th className="pr-4">Status</th>
              <th className="pr-4">Última alteração</th>
              <th>Acesso</th>
            </tr>
          </thead>
          <tbody>
            {data.posts.map((p) => (
              <tr key={p.id} className="border-b border-border">
                <td className="py-5 pr-4 min-w-52">
                  <Link
                    to="/blog/editor/$id"
                    params={{ id: p.id }}
                    className="font-semibold hover:text-brand-orange"
                  >
                    {p.title || "Sem título"}
                  </Link>
                </td>
                <td className="pr-4">{p.author_name || "—"}</td>
                <td className="pr-4">
                  {isPublished(p.status, p.publish_at, Date.now())
                    ? "Publicado"
                    : STATUSES[p.status as keyof typeof STATUSES]}
                </td>
                <td className="pr-4 whitespace-nowrap">
                  {new Date(p.updated_at).toLocaleDateString("pt-BR")}
                </td>
                <td>
                  <Button asChild variant="link">
                    <Link to="/blog/editor/$id" params={{ id: p.id }}>
                      Abrir
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.posts.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">Nenhum artigo nesta seleção.</p>
        )}
      </div>
      {data.total > 25 && (
        <div className="flex items-center justify-center gap-4 mt-8">
          <Button
            variant="outline"
            size="icon"
            disabled={search.page === 1}
            aria-label="Página anterior"
            onClick={() => filter({ page: search.page - 1 })}
          >
            <ArrowLeft />
          </Button>
          <span>
            {search.page} / {Math.ceil(data.total / 25)}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Próxima página"
            disabled={search.page * 25 >= data.total}
            onClick={() => filter({ page: search.page + 1 })}
          >
            <ArrowRight />
          </Button>
        </div>
      )}
    </EditorialShell>
  );
}
