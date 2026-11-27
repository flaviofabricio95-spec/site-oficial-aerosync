import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json, Tables } from "@/integrations/supabase/types";
import { filtersSchema, idSchema, postSchema } from "./schemas";
function publicPost(p: Partial<Tables<"blog_public_posts">>) {
  return {
    id: p.id ?? "",
    title: p.title ?? "",
    subtitle: p.subtitle ?? "",
    slug: p.slug ?? "",
    category_id: p.category_id ?? null,
    excerpt: p.excerpt ?? "",
    content: p.content ?? { type: "doc", content: [] },
    cover_path: p.cover_path ?? "",
    cover_alt: p.cover_alt ?? "",
    seo_title: p.seo_title ?? "",
    seo_description: p.seo_description ?? "",
    author_name: p.author_name ?? "",
    reading_minutes: p.reading_minutes ?? 1,
    publish_at: p.publish_at ?? null,
    featured: p.featured ?? false,
    blog_categories: p.category_name
      ? { name: p.category_name, slug: p.category_slug ?? "" }
      : null,
    blog_post_tags: (p.tag_names ?? []).map((name) => ({ blog_tags: { name } })),
  };
}

export const getBlog = createServerFn({ method: "GET" })
  .inputValidator(filtersSchema)
  .handler(async ({ data }) => {
    const { publicClient } = await import("./public.server");
    const db = publicClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!);
    let query = db
      .from("blog_public_posts")
      .select(
        "id,title,subtitle,slug,category_id,excerpt,cover_path,cover_alt,author_name,reading_minutes,publish_at,featured,category_name,category_slug",
        { count: "exact" },
      )
      .order("publish_at", { ascending: false });
    if (data.category) query = query.eq("category_id", data.category);
    if (data.q) query = query.ilike("title", `%${data.q.replace(/[%_]/g, "")}%`);
    const [posts, categories, featured, recent] = await Promise.all([
      query.range((data.page - 1) * 9, data.page * 9 - 1),
      db.from("blog_categories").select("*").order("name"),
      db
        .from("blog_public_posts")
        .select(
          "id,title,slug,excerpt,cover_path,cover_alt,author_name,reading_minutes,publish_at,category_name,category_slug",
        )
        .eq("featured", true)
        .order("publish_at", { ascending: false })
        .limit(1),
      db
        .from("blog_public_posts")
        .select("title,slug,publish_at")
        .order("publish_at", { ascending: false })
        .limit(4),
    ]);
    if (posts.error || categories.error || featured.error || recent.error)
      throw new Error("Não foi possível carregar o blog. Tente novamente.");
    return {
      posts: (posts.data ?? []).map(publicPost),
      total: posts.count ?? 0,
      categories: categories.data ?? [],
      featured: featured.data?.[0] ? publicPost(featured.data[0]) : null,
      recent: (recent.data ?? []).map(publicPost),
    };
  });
export const getArticle = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().max(200) }))
  .handler(async ({ data }) => {
    const { publicClient } = await import("./public.server");
    const db = publicClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!);
    const result = await db
      .from("blog_public_posts")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (result.error) throw new Error("Não foi possível carregar o artigo.");
    if (!result.data) throw notFound();
    let relatedQuery = db
      .from("blog_public_posts")
      .select("title,slug,excerpt,cover_path,cover_alt,reading_minutes")
      .neq("id", result.data.id)
      .order("publish_at", { ascending: false })
      .limit(3);
    if (result.data.category_id)
      relatedQuery = relatedQuery.eq("category_id", result.data.category_id);
    const related = await relatedQuery;
    const request = getRequest();
    const origin = new URL(request.url).origin;
    return {
      post: publicPost(result.data),
      related: (related.data ?? []).map(publicPost),
      origin: origin.includes("localhost") ? "https://elite-launch-pad.lovable.app" : origin,
    };
  });
export const getEditorial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      q: z.string().default(""),
      status: z.string().default(""),
      category: z.string().default(""),
      author: z.string().default(""),
      created: z.string().default(""),
      published: z.string().default(""),
      page: z.number().int().min(1).default(1),
    }),
  )
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const role = await context.supabase
      .from("user_roles")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!role.data?.active) throw new Error("Seu acesso ao blog não está autorizado.");
    let query = context.supabase
      .from("blog_posts")
      .select(
        "id,title,slug,status,author_name,author_id,category_id,created_at,publish_at,updated_at",
        { count: "exact" },
      )
      .order("updated_at", { ascending: false });
    if (role.data.role !== "admin") query = query.eq("author_id", context.userId);
    if (data.q) query = query.ilike("title", `%${data.q.replace(/[%_]/g, "")}%`);
    if (data.status === "published")
      query = query
        .in("status", ["published", "scheduled"])
        .lte("publish_at", new Date().toISOString());
    else if (data.status === "scheduled")
      query = query.eq("status", "scheduled").gt("publish_at", new Date().toISOString());
    else if (data.status) query = query.eq("status", data.status);
    if (data.category) query = query.eq("category_id", data.category);
    if (data.author) query = query.ilike("author_name", `%${data.author.replace(/[%_]/g, "")}%`);
    if (data.created) query = query.gte("created_at", data.created);
    if (data.published) query = query.gte("publish_at", data.published);
    const counts = await Promise.all(
      [
        "draft",
        "pending",
        "review",
        "needs_changes",
        "approved",
        "scheduled",
        "published",
        "archived",
      ].map(async (status) => {
        let q = context.supabase.from("blog_posts").select("id", { count: "exact", head: true });
        if (status === "published")
          q = q
            .in("status", ["published", "scheduled"])
            .lte("publish_at", new Date().toISOString());
        else if (status === "scheduled")
          q = q.eq("status", "scheduled").gt("publish_at", new Date().toISOString());
        else q = q.eq("status", status);
        if (role.data?.role !== "admin") q = q.eq("author_id", context.userId);
        const count = await q;
        if (count.error) throw new Error("Não foi possível contar os artigos.");
        return { status, count: count.count ?? 0 };
      }),
    );
    const [posts, categories] = await Promise.all([
      query.range((data.page - 1) * 25, data.page * 25 - 1),
      context.supabase.from("blog_categories").select("*").order("name"),
    ]);
    if (posts.error || categories.error) throw new Error("Não foi possível carregar o painel.");
    return {
      role: role.data.role,
      userId: context.userId,
      posts: posts.data ?? [],
      total: posts.count ?? 0,
      categories: categories.data ?? [],
      counts,
    };
  });
export const createArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const result = await context.supabase
      .from("blog_posts")
      .insert({ slug: `artigo-${crypto.randomUUID()}`, author_id: context.userId })
      .select("id")
      .single();
    if (result.error) throw new Error("Não foi possível criar o rascunho. Verifique seu acesso.");
    return result.data;
  });
export const editArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(idSchema)
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const [role, post, categories, history] = await Promise.all([
      context.supabase.from("user_roles").select("*").eq("user_id", context.userId).maybeSingle(),
      context.supabase
        .from("blog_posts")
        .select("*,blog_post_tags(blog_tags(name))")
        .eq("id", data.id)
        .single(),
      context.supabase.from("blog_categories").select("*").order("name"),
      context.supabase
        .from("blog_history")
        .select("id,old_status,new_status,note,actor_id,created_at")
        .eq("post_id", data.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    if (
      !role.data?.active ||
      post.error ||
      !post.data ||
      (role.data.role !== "admin" && post.data.author_id !== context.userId)
    )
      throw new Error("Artigo indisponível para seu acesso.");
    if (categories.error || history.error) throw new Error("Não foi possível carregar o editor.");
    return {
      post: post.data,
      role: role.data.role,
      userId: context.userId,
      categories: categories.data ?? [],
      history: history.data ?? [],
    };
  });
export const saveArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(postSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("blog_save_article", {
      payload: JSON.parse(JSON.stringify(data)) as Json,
    });
    if (result.error)
      throw new Error(
        result.error.message.includes("outra janela")
          ? result.error.message
          : result.error.message.includes("Preencha") ||
              result.error.message.includes("justificativa") ||
              result.error.message.includes("data de publicação")
            ? result.error.message
            : "Não foi possível salvar. Verifique a URL exclusiva e suas permissões.",
      );
    const history = await context.supabase
      .from("blog_history")
      .select("id,old_status,new_status,note,actor_id,created_at")
      .eq("post_id", data.id)
      .order("created_at", { ascending: false })
      .limit(100);
    return { ...result.data, history: history.data ?? [] };
  });
export const deleteArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(idSchema)
  .handler(async ({ data, context }) => {
    const { data: admin, error } = await context.supabase.rpc("blog_admin");
    if (error || !admin) throw new Error("Acesso negado.");
    const result = await context.supabase.from("blog_posts").delete().eq("id", data.id);
    if (result.error) throw new Error("Não foi possível excluir o artigo.");
    return { ok: true };
  });
export const manageCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      action: z.enum(["save", "delete", "reclassify"]),
      id: z.uuid().optional(),
      name: z.string().max(150).default(""),
      slug: z.string().max(150).default(""),
      destination: z.uuid().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("blog_admin");
    if (!admin) throw new Error("Acesso negado.");
    if (data.action === "reclassify" && data.id && data.destination) {
      const r = await context.supabase.rpc("blog_reclassify_category", {
        source: data.id,
        destination: data.destination,
      });
      if (r.error) throw new Error("Não foi possível reclassificar.");
    } else if (data.action === "delete" && data.id) {
      const r = await context.supabase.from("blog_categories").delete().eq("id", data.id);
      if (r.error)
        throw new Error("Há artigos vinculados. Escolha uma categoria para reclassificá-los.");
    } else {
      if (!data.name.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug))
        throw new Error("Informe nome e URL válidos.");
      const r = data.id
        ? await context.supabase
            .from("blog_categories")
            .update({ name: data.name, slug: data.slug })
            .eq("id", data.id)
        : await context.supabase
            .from("blog_categories")
            .insert({ name: data.name, slug: data.slug });
      if (r.error) throw new Error("Categoria ou URL já utilizada.");
    }
    return { ok: true };
  });
export const getMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { data: admin } = await context.supabase.rpc("blog_admin");
    if (!admin) throw new Error("Acesso negado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const roles = await context.supabase.from("user_roles").select("*");
    const users = [];
    let page = 1;
    while (true) {
      const r = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 100 });
      if (r.error) throw new Error("Não foi possível carregar os usuários.");
      users.push(
        ...r.data.users.map((u) => ({ id: u.id, email: u.email ?? "", created_at: u.created_at })),
      );
      if (r.data.users.length < 100) break;
      page++;
    }
    return {
      users: users.map((u) => ({
        ...u,
        role: roles.data?.find((r) => r.user_id === u.id)?.role ?? "none",
        active: roles.data?.find((r) => r.user_id === u.id)?.active ?? false,
      })),
      userId: context.userId,
    };
  });
export const manageMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      action: z.enum(["invite", "create", "access", "reset"]),
      email: z.string().email().optional(),
      id: z.uuid().optional(),
      password: z.string().min(12).max(128).optional(),
      role: z.enum(["admin", "author"]).default("author"),
      active: z.boolean().default(true),
    }),
  )
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("blog_admin");
    if (!admin) throw new Error("Acesso negado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.action === "access" && data.id) {
      const r = await context.supabase.rpc("blog_set_access", {
        target: data.id,
        new_role: data.role,
        enabled: data.active,
      });
      if (r.error) throw new Error("Não é permitido alterar seu próprio acesso.");
    } else if (data.action === "reset" && data.id && data.password) {
      const r = await supabaseAdmin.auth.admin.updateUserById(data.id, { password: data.password });
      if (r.error) throw new Error("Não foi possível redefinir a senha.");
    } else if ((data.action === "invite" || data.action === "create") && data.email) {
      if (data.action === "create" && !data.password) throw new Error("Informe a senha inicial.");
      const origin = "https://elite-launch-pad.lovable.app";
      const r =
        data.action === "invite"
          ? await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
              redirectTo: `${origin}/reset-password`,
            })
          : await supabaseAdmin.auth.admin.createUser({
              email: data.email,
              password: data.password,
              email_confirm: true,
            });
      if (r.error || !r.data.user)
        throw new Error("Não foi possível criar ou convidar esse usuário. Verifique se já existe.");
      const access = await context.supabase.rpc("blog_set_access", {
        target: r.data.user.id,
        new_role: data.role,
        enabled: true,
      });
      if (access.error) {
        await supabaseAdmin.auth.admin.deleteUser(r.data.user.id);
        throw new Error("Não foi possível atribuir o acesso.");
      }
    } else throw new Error("Preencha os dados necessários.");
    return { ok: true };
  });
