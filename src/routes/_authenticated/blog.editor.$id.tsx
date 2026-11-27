import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { editQuery } from "@/lib/blog/queries";
import { blogHead } from "@/lib/blog/head";
import { BlogError, BlogNotFound } from "@/components/blog/BlogShell";
import { ArticleEditor } from "@/components/blog/ArticleEditor";
export const Route = createFileRoute("/_authenticated/blog/editor/$id")({
  loader: ({ context, params }) => context.queryClient.fetchQuery({ ...editQuery(params.id), staleTime: 0 }),
  head: () =>
    blogHead(
      "Editor de artigos — AeroSync",
      "Criação e revisão de conteúdo aeronáutico.",
      "/blog/editor",
      true,
    ),
  component: EditorPage,
  errorComponent: BlogError,
  notFoundComponent: BlogNotFound,
});
function EditorPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(editQuery(id));
  return <ArticleEditor key={id} data={data} />;
}
