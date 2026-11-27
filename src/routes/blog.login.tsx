import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/blog/Login";
import { blogHead } from "@/lib/blog/head";
export const Route = createFileRoute("/blog/login")({
  head: () =>
    blogHead(
      "Login editorial — AeroSync",
      "Acesso de colaboradores ao blog AeroSync.",
      "/blog/login",
      true,
    ),
  component: Login,
});
