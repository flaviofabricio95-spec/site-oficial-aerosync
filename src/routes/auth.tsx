import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/blog/Login";
import { blogHead } from "@/lib/blog/head";
export const Route = createFileRoute("/auth")({
  head: () =>
    blogHead("Acesso restrito — AeroSync", "Entre na área editorial AeroSync.", "/auth", true),
  component: Login,
});
