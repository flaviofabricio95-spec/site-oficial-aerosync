import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/blog/images/$postId/$file")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[a-f0-9-]{36}$/.test(params.postId) || !/^[a-zA-Z0-9.-]+$/.test(params.file))
          return new Response("Not found", { status: 404 });
        const { publicClient } = await import("@/lib/blog/public.server");
        const db = publicClient(
          process.env["SUPABASE_URL"]!,
          process.env["SUPABASE_PUBLISHABLE_KEY"]!,
        );
        const { data, error } = await db.storage
          .from("blog-images")
          .download(`${params.postId}/${params.file}`);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "Content-Type": data.type,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
