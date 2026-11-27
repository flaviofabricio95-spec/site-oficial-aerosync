import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useBlocker } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { JSONContent } from "@tiptap/react";
import { Save, Eye, Send, Trash2, ImagePlus, ArrowLeft, Check, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EditorialShell } from "./EditorialShell";
import { RichEditor } from "./RichEditor";
import { ArticleContent, PrivateImage, imageUrl } from "./ArticleContent";
import { editArticle, saveArticle, deleteArticle } from "@/lib/blog/blog.functions";
import { STATUSES, canEdit, MAX_IMAGE_BYTES, IMAGE_TYPES, type Status } from "@/lib/blog/rules";
import { editQuery } from "@/lib/blog/queries";
import { postSchema } from "@/lib/blog/schemas";
import type { z } from "zod";
type Form = z.infer<typeof postSchema>;
type Data = Awaited<ReturnType<typeof editArticle>>;
export function ArticleEditor({ data }: { data: Data }) {
  const p = data.post;
  const [form, setForm] = useState<Form>({
    id: p.id,
    revision: p.revision,
    title: p.title,
    subtitle: p.subtitle,
    slug: p.slug,
    author_name: p.author_name,
    category_id: p.category_id,
    excerpt: p.excerpt,
    content: p.content as JSONContent,
    cover_path: p.cover_path,
    cover_alt: p.cover_alt,
    seo_title: p.seo_title,
    seo_description: p.seo_description,
    reading_minutes: p.reading_minutes,
    featured: p.featured,
    status: p.status as Status,
    review_note: p.review_note,
    publish_at: p.publish_at,
    tags: p.blog_post_tags.flatMap((t) => (t.blog_tags ? [t.blog_tags.name] : [])),
  });
  const [history, setHistory] = useState(data.history);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);
  const [savedAt, setSavedAt] = useState("");
  const [tagText, setTagText] = useState(form.tags.join(", "));
  const saveFn = useServerFn(saveArticle);
  const deleteFn = useServerFn(deleteArticle);
  const client = useQueryClient();
  const navigate = useNavigate();
  const revision = useRef(p.revision);
  const changes = useRef(0);
  const dirtyRef = useRef(false);
  const saving = useRef(false);
  const live = useRef(true);
  const latest = useRef(form);
  latest.current = form;
  const blocker = useBlocker({
    shouldBlockFn: () => dirtyRef.current,
    enableBeforeUnload: dirty,
    withResolver: true,
  });
  const editable = canEdit(data.role, true, p.author_id === data.userId, form.status);
  function change<K extends keyof Form>(key: K, value: Form[K]) {
    changes.current++;
    dirtyRef.current = true;
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setMessage("");
  }
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save(status?: Status) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    setMessage("");
    const sequence = changes.current;
    const snapshot = {
      ...latest.current,
      revision: revision.current,
      ...(status ? { status } : {}),
      ...(status === "published" ? { publish_at: new Date().toISOString() } : {}),
    };
    try {
      const parsed = postSchema.safeParse(snapshot);
      if (!parsed.success) throw new Error("Verifique os campos, a URL e os limites de texto.");
      const saved = await saveFn({ data: parsed.data });
      revision.current = saved.revision;
      setHistory(saved.history);
      client.setQueryData(editQuery(p.id).queryKey, {
        ...data,
        post: {
          ...saved,
          blog_post_tags: parsed.data.tags.map((name) => ({ blog_tags: { name } })),
        },
        history: saved.history,
      });
      setForm((f) => ({
        ...f,
        revision: saved.revision,
        status: saved.status as Status,
        publish_at: saved.publish_at,
      }));
      if (changes.current === sequence) {
        dirtyRef.current = false;
        setDirty(false);
      }
      setSavedAt(new Date().toLocaleTimeString("pt-BR"));
      void client.invalidateQueries({ queryKey: ["editorial"], refetchType: "none" });
      void client.invalidateQueries({ queryKey: ["blog"], refetchType: "none" });
      void client.invalidateQueries({ queryKey: ["article"], refetchType: "none" });
      return true;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    } finally {
      saving.current = false;
      if (live.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (!dirty || !editable || busy || message) return;
    const timeout = window.setTimeout(() => {
      void save();
    }, 2000);
    return () => window.clearTimeout(timeout);
  }, [form, dirty, busy, editable, message]);
  async function upload(file: File) {
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      setMessage("Use JPG, PNG ou WebP de até 5 MB.");
      throw new Error("Imagem inválida");
    }
    const extension =
      file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const path = `${p.id}/${crypto.randomUUID()}.${extension}`;
    const r = await supabase.storage
      .from("blog-images")
      .upload(path, file, { contentType: file.type });
    if (r.error) {
      setMessage("Não foi possível enviar a imagem. Verifique seu acesso.");
      throw r.error;
    }
    return { src: imageUrl(path), alt: file.name.replace(/\.[^.]+$/, "") };
  }
  async function cover(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const r = await upload(file);
      change("cover_path", r.src.replace("/api/public/blog/images/", ""));
    } catch {}
    e.target.value = "";
  }
  async function remove() {
    if (!window.confirm("Excluir permanentemente este artigo e seu histórico?")) return;
    try {
      await deleteFn({ data: { id: p.id } });
      dirtyRef.current = false;
      setDirty(false);
      await client.invalidateQueries({ queryKey: ["editorial"] });
      await navigate({ to: "/blog/painel" });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível excluir.");
    }
  }
  async function back() {
    if (dirty && !(await save())) return;
    await client.invalidateQueries({ queryKey: ["editorial"] });
    await navigate({ to: "/blog/painel" });
  }
  return (
    <EditorialShell admin={data.role === "admin"} beforeSignOut={async () => !dirtyRef.current || await save()}>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
        <div>
          <Button variant="link" className="px-0" onClick={() => void back()}>
            <ArrowLeft /> Artigos
          </Button>
          <h1 className="font-display text-3xl mt-3">{p.title || "Novo artigo"}</h1>
          <p className="text-muted-foreground text-sm mt-2">
            {STATUSES[form.status]} ·{" "}
            {busy
              ? "Salvando…"
              : dirty
                ? "Alterações não salvas"
                : savedAt
                  ? `Salvo às ${savedAt}`
                  : "Salvo"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setPreview(!preview)}>
            <Eye /> {preview ? "Voltar ao editor" : "Prévia"}
          </Button>
          <Button onClick={() => void save()} disabled={!editable || busy}>
            <Save /> Salvar
          </Button>
          {data.role === "author" && editable && (
            <Button onClick={() => void save("pending")} disabled={busy}>
              <Send /> Enviar para aprovação
            </Button>
          )}
        </div>
      </div>
      {message && (
        <p role="alert" className="border border-destructive text-destructive rounded-md p-4 mb-6">
          {message}
        </p>
      )}
      {form.review_note && data.role !== "admin" && (
        <aside className="border-l-4 border-brand-orange bg-muted p-5 mb-7">
          <p className="font-semibold mb-2">Observações da revisão</p>
          <p>{form.review_note}</p>
        </aside>
      )}
      {preview ? (
        <div className="max-w-4xl mx-auto py-6">
          <p className="text-brand-orange text-sm">
            {data.categories.find((c) => c.id === form.category_id)?.name}
          </p>
          <h2 className="font-display text-4xl mt-4">{form.title}</h2>
          <p className="text-xl text-muted-foreground mt-4">{form.subtitle}</p>
          <p className="text-sm my-6">
            {form.author_name} · {form.reading_minutes} min de leitura
          </p>
          {form.cover_path && (
            <PrivateImage
              path={form.cover_path}
              alt={form.cover_alt}
              className="w-full aspect-video object-cover rounded-md mb-8"
            />
          )}
          <ArticleContent content={form.content} privateImages />
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-8">
          <section className="min-w-0 space-y-6">
            <label className="blog-field">
              Título
              <input
                value={form.title}
                maxLength={200}
                disabled={!editable}
                onChange={(e) => change("title", e.target.value)}
              />
            </label>
            <label className="blog-field">
              Subtítulo
              <input
                value={form.subtitle}
                maxLength={300}
                disabled={!editable}
                onChange={(e) => change("subtitle", e.target.value)}
              />
            </label>
            <label className="blog-field">
              Resumo
              <textarea
                value={form.excerpt}
                maxLength={600}
                disabled={!editable}
                rows={3}
                onChange={(e) => change("excerpt", e.target.value)}
              />
            </label>
            <div>
              <h2 className="text-sm font-medium mb-3">Conteúdo</h2>
              <RichEditor
                value={form.content}
                editable={editable}
                upload={upload}
                onChange={(v) => {
                  change("content", v);
                }}
              />
            </div>
            <section className="border-t border-border pt-6 space-y-5">
              <h2 className="font-display text-2xl">Busca e compartilhamento</h2>
              <label className="blog-field">
                Título SEO
                <input
                  value={form.seo_title}
                  disabled={!editable}
                  maxLength={200}
                  onChange={(e) => change("seo_title", e.target.value)}
                />
              </label>
              <label className="blog-field">
                Descrição SEO
                <textarea
                  value={form.seo_description}
                  disabled={!editable}
                  maxLength={300}
                  onChange={(e) => change("seo_description", e.target.value)}
                />
              </label>
            </section>
          </section>
          <aside className="space-y-6 min-w-0">
            <label className="blog-field">
              Categoria
              <select
                value={form.category_id ?? ""}
                disabled={!editable}
                onChange={(e) => change("category_id", e.target.value || null)}
              >
                <option value="">Selecione</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="blog-field">
              Autor do artigo
              <input
                value={form.author_name}
                disabled={!editable}
                maxLength={150}
                onChange={(e) => change("author_name", e.target.value)}
              />
            </label>
            <label className="blog-field">
              URL do artigo
              <input
                value={form.slug}
                disabled={!editable}
                maxLength={200}
                onChange={(e) => change("slug", e.target.value)}
              />
            </label>
            <label className="blog-field">
              Tags
              <input
                value={tagText}
                disabled={!editable}
                onChange={(e) => {
                  setTagText(e.target.value);
                  change("tags", [
                    ...new Set(
                      e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    ),
                  ]);
                }}
                placeholder="SGSO, ANAC"
              />
            </label>
            <label className="blog-field">
              Tempo de leitura (minutos)
              <input
                type="number"
                min={1}
                max={999}
                value={form.reading_minutes}
                disabled={!editable}
                onChange={(e) => change("reading_minutes", Math.max(1, Number(e.target.value)))}
              />
            </label>
            <section className="space-y-4">
              <h2 className="text-sm font-medium">Imagem de capa</h2>
              {form.cover_path && (
                <PrivateImage
                  path={form.cover_path}
                  alt={form.cover_alt}
                  className="w-full aspect-video object-cover rounded-md"
                />
              )}
              <Button asChild variant="outline" disabled={!editable}>
                <label className={!editable ? "pointer-events-none opacity-50" : ""}>
                  <ImagePlus /> Selecionar capa
                  <input
                    type="file"
                    disabled={!editable}
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => void cover(e)}
                  />
                </label>
              </Button>
              <label className="blog-field">
                Texto alternativo
                <input
                  value={form.cover_alt}
                  maxLength={300}
                  disabled={!editable}
                  onChange={(e) => change("cover_alt", e.target.value)}
                />
              </label>
            </section>
            {data.role === "admin" && (
              <section className="border-t border-border pt-6 space-y-4">
                <h2 className="font-display text-2xl">Revisão e publicação</h2>
                <label className="flex gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => change("featured", e.target.checked)}
                  />{" "}
                  Artigo em destaque
                </label>
                <label className="blog-field">
                  Parecer editorial
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={form.review_note}
                    onChange={(e) => change("review_note", e.target.value)}
                  />
                </label>
                <label className="blog-field">
                  Status
                  <select
                    value={form.status}
                    onChange={(e) => change("status", e.target.value as Status)}
                  >
                    {Object.entries(STATUSES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="blog-field">
                  Data de publicação
                  <input
                    type="datetime-local"
                    value={
                      form.publish_at
                        ? new Date(
                            new Date(form.publish_at).getTime() -
                              new Date().getTimezoneOffset() * 60000,
                          )
                            .toISOString()
                            .slice(0, 16)
                        : ""
                    }
                    onChange={(e) =>
                      change(
                        "publish_at",
                        e.target.value ? new Date(e.target.value).toISOString() : null,
                      )
                    }
                  />
                </label>
                <Button className="w-full" disabled={busy} onClick={() => void save("approved")}>
                  <Check /> Aprovar
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void save("needs_changes")}
                >
                  Solicitar ajustes
                </Button>
                <Button className="w-full" disabled={busy} onClick={() => void save("published")}>
                  Publicar agora
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void save("scheduled")}
                >
                  <Calendar /> Agendar
                </Button>
                <Button
                  variant="destructive"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void remove()}
                >
                  <Trash2 /> Excluir artigo
                </Button>
              </section>
            )}
          </aside>
        </div>
      )}
      {blocker.status === "blocked" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Alterações não salvas"
          className="fixed inset-0 z-50 bg-background/95 flex items-center justify-center p-6"
        >
          <div className="max-w-md border border-border bg-card rounded-md p-8">
            <h2 className="font-display text-2xl">Alterações não salvas</h2>
            <p className="text-muted-foreground text-sm mt-4">
              Salve antes de sair para manter o conteúdo deste artigo.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Button
                disabled={busy}
                onClick={() =>
                  void save().then((ok) => {
                    if (ok) blocker.proceed?.();
                  })
                }
              >
                Salvar e sair
              </Button>
              <Button variant="outline" onClick={() => blocker.reset?.()}>
                Continuar editando
              </Button>
            </div>
          </div>
        </div>
      )}
      <section className="border-t border-border mt-12 pt-7">
        <h2 className="font-display text-2xl mb-5">Histórico editorial</h2>
        <div className="space-y-4">
          {history.map((h) => (
            <div key={h.id} className="text-sm border-b border-border pb-4">
              <p className="font-medium">
                {h.old_status ? STATUSES[h.old_status as Status] : "Criação"} →{" "}
                {h.new_status ? STATUSES[h.new_status as Status] : ""}
              </p>
              <p className="text-muted-foreground mt-1">
                {new Date(h.created_at).toLocaleString("pt-BR")} ·{" "}
                {h.actor_id === data.userId ? "Você" : h.actor_id?.slice(0, 8) || "Sistema"}
              </p>
              {h.note && <p className="mt-2">{h.note}</p>}
            </div>
          ))}
        </div>
      </section>
    </EditorialShell>
  );
}
