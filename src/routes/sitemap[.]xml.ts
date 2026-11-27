import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { publicClient } = await import("@/lib/blog/public.server");
        const db = publicClient(
          process.env["SUPABASE_URL"]!,
          process.env["SUPABASE_PUBLISHABLE_KEY"]!,
        );
        const slugs: string[] = [];
        for (let page = 0; ; page++) {
          const result = await db
            .from("blog_public_posts")
            .select("slug")
            .order("id")
            .range(page * 1000, page * 1000 + 999);
          if (result.error) return new Response("Unavailable", { status: 503 });
          slugs.push(...(result.data ?? []).flatMap((p) => (p.slug ? [p.slug] : [])));
          if ((result.data?.length ?? 0) < 1000) break;
        }
        const paths = [
          "/",
          "/historia",
          "/servicos",
          "/contato",
          "/blog",
          ...slugs.map((s) => `/blog/${encodeURIComponent(s)}`),
        ];
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>https://elite-launch-pad.lovable.app${p}</loc></url>`).join("")}</urlset>`;
        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "no-store" },
        });
      },
    },
  },
});
