import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { JSONContent } from "@tiptap/react";
import { ArrowLeft, ArrowUpRight, Clock, Linkedin, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BlogShell, BlogError, BlogNotFound } from "@/components/blog/BlogShell";
import { ArticleContent, imageUrl } from "@/components/blog/ArticleContent";
import { articleQuery } from "@/lib/blog/queries";
import { blogHead } from "@/lib/blog/head";
export const Route = createFileRoute("/blog/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(articleQuery(params.slug)),
  head: ({ loaderData }) => {
    if (!loaderData)
      return blogHead("Artigo indisponível — AeroSync", "Publicação indisponível.", "/blog", true);
    const p = loaderData.post;
    const title = p.seo_title || `${p.title} — AeroSync`;
    const description = p.seo_description || p.excerpt;
    const url = `${loaderData.origin}/blog/${p.slug}`;
    const image = `${loaderData.origin}${imageUrl(p.cover_path)}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:image", content: image },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: p.title,
            description,
            image,
            author: { "@type": "Person", name: p.author_name },
            publisher: { "@type": "Organization", name: "AeroSync Consultoria" },
            datePublished: p.publish_at,
            mainEntityOfPage: url,
          }).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  component: Article,
  errorComponent: BlogError,
  notFoundComponent: BlogNotFound,
});
function Article() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(articleQuery(slug));
  const p = data.post;
  const url = `${data.origin}/blog/${p.slug}`;
  const commercial =
    p.blog_categories?.slug === "seguranca-operacional"
      ? "Fortaleça seu SGSO com orientação especializada."
      : p.blog_categories?.slug === "manutencao-aeronautica"
        ? "Conformidade e excelência na manutenção aeronáutica."
        : p.blog_categories?.slug === "auditorias-qualidade"
          ? "Transforme suas auditorias em melhoria contínua."
          : "Leve a conformidade para sua operação.";
  return (
    <BlogShell>
      <main>
        <header className="max-w-4xl mx-auto px-6 pt-12 pb-10">
          <Button asChild variant="link" className="px-0">
            <Link to="/blog">
              <ArrowLeft /> Voltar ao blog
            </Link>
          </Button>
          <p className="text-brand-orange text-sm font-semibold uppercase mt-8">
            {p.blog_categories?.name}
          </p>
          <h1 className="font-display text-4xl md:text-5xl leading-tight mt-4">{p.title}</h1>
          {p.subtitle && (
            <p className="text-xl text-muted-foreground mt-5 leading-relaxed">{p.subtitle}</p>
          )}
          <div className="flex flex-wrap gap-3 text-sm border-t border-border pt-6 mt-8">
            <span>{p.author_name}</span>
            <span>
              · {new Date(p.publish_at ?? "").toLocaleDateString("pt-BR", { timeZone: "UTC" })}
            </span>
            <Clock size={18} />
            <span>{p.reading_minutes} min de leitura</span>
          </div>
        </header>
        <div className="max-w-6xl mx-auto px-6">
          <img
            src={imageUrl(p.cover_path)}
            alt={p.cover_alt}
            className="w-full aspect-[16/9] object-cover rounded-md"
          />
        </div>
        <div className="max-w-3xl mx-auto px-6 py-12">
          <ArticleContent content={p.content as JSONContent} />
          <div className="flex flex-wrap gap-2 mt-8">
            {p.blog_post_tags.map((t) => (
              <span key={t.blog_tags?.name} className="text-xs text-muted-foreground">
                #{t.blog_tags?.name}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3 border-y border-border py-5 mt-10">
            <span className="text-sm mr-auto">Compartilhar artigo</span>
            <Button asChild variant="outline" size="icon">
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Compartilhar no LinkedIn"
              >
                <Linkedin />
              </a>
            </Button>
            <Button asChild variant="outline" size="icon">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${p.title} ${url}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Compartilhar no WhatsApp"
              >
                <MessageCircle />
              </a>
            </Button>
          </div>
        </div>
        <section className="bg-muted py-14">
          <div className="max-w-4xl mx-auto px-6">
            <h2 className="font-display text-3xl">{commercial}</h2>
            <div className="flex flex-wrap gap-3 mt-6">
              <Button asChild>
                <Link to="/servicos">
                  Conhecer serviços <ArrowUpRight />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/contato">Falar com a AeroSync</Link>
              </Button>
            </div>
          </div>
        </section>
        {data.related.length > 0 && (
          <section className="max-w-7xl mx-auto px-6 py-14">
            <h2 className="font-display text-3xl mb-8">Continue a leitura</h2>
            <div className="grid md:grid-cols-3 gap-8">
              {data.related.map((r) => (
                <article key={r.slug}>
                  <Link to="/blog/$slug" params={{ slug: r.slug }}>
                    <img
                      src={imageUrl(r.cover_path)}
                      alt={r.cover_alt}
                      loading="lazy"
                      className="w-full aspect-video object-cover rounded-md"
                    />
                    <h3 className="font-display text-2xl mt-4">{r.title}</h3>
                  </Link>
                  <p className="text-sm text-muted-foreground mt-3">{r.excerpt}</p>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </BlogShell>
  );
}
