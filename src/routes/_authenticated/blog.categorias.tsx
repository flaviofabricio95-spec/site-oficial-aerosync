import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditorialShell } from "@/components/blog/EditorialShell";
import { BlogError, BlogNotFound } from "@/components/blog/BlogShell";
import { editorialQuery } from "@/lib/blog/queries";
import { manageCategory } from "@/lib/blog/blog.functions";
import { blogHead } from "@/lib/blog/head";
import { slugify } from "@/lib/blog/rules";
const filters = {
  q: "",
  status: "",
  category: "",
  author: "",
  created: "",
  published: "",
  page: 1,
};
export const Route = createFileRoute("/_authenticated/blog/categorias")({
  loader: ({ context }) => context.queryClient.ensureQueryData(editorialQuery(filters)),
  head: () =>
    blogHead(
      "Categorias editoriais — AeroSync",
      "Organização do conhecimento aeronáutico.",
      "/blog/categorias",
      true,
    ),
  component: Categories,
  errorComponent: BlogError,
  notFoundComponent: BlogNotFound,
});
function Categories() {
  const { data } = useSuspenseQuery(editorialQuery(filters));
  const client = useQueryClient();
  const manage = useServerFn(manageCategory);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [reclassify, setReclassify] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    await client.invalidateQueries({ queryKey: ["editorial"] });
    await client.invalidateQueries({ queryKey: ["blog"] });
  }
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await manage({
        data: {
          action: "save",
          name,
          slug,
          ...(editing && editing !== "new" ? { id: editing } : {}),
        },
      });
      setEditing(null);
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Excluir esta categoria?")) return;
    setBusy(true);
    setMessage("");
    try {
      await manage({ data: { action: "delete", id } });
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível excluir.");
      setReclassify(id);
    } finally {
      setBusy(false);
    }
  }
  async function move() {
    if (!reclassify || !destination) return;
    setBusy(true);
    try {
      await manage({ data: { action: "reclassify", id: reclassify, destination } });
      setReclassify(null);
      setMessage("Artigos reclassificados e categoria removida.");
      await refresh();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível reclassificar.");
    } finally {
      setBusy(false);
    }
  }
  if (data.role !== "admin")
    return (
      <EditorialShell>
        <h1 className="font-display text-3xl">Acesso reservado ao administrador</h1>
      </EditorialShell>
    );
  return (
    <EditorialShell admin>
      <div className="flex justify-between items-center flex-wrap gap-4">
        <h1 className="font-display text-4xl">Categorias</h1>
        <Button
          onClick={() => {
            setEditing("new");
            setName("");
            setSlug("");
          }}
        >
          <Plus /> Nova categoria
        </Button>
      </div>
      {message && (
        <p role="status" className="mt-6">
          {message}
        </p>
      )}
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="border-y border-border my-8 py-6 flex flex-wrap gap-4 items-end"
        >
          <label className="blog-field flex-1">
            Nome
            <input
              value={name}
              required
              maxLength={150}
              onChange={(e) => {
                setName(e.target.value);
                if (editing === "new") setSlug(slugify(e.target.value));
              }}
            />
          </label>
          <label className="blog-field flex-1">
            URL
            <input
              value={slug}
              required
              maxLength={150}
              onChange={(e) => setSlug(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy}>
            <Check /> Salvar
          </Button>
          <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
            <X /> Cancelar
          </Button>
        </form>
      )}
      {reclassify && (
        <section className="bg-muted p-6 my-8 border-l-4 border-brand-orange">
          <h2 className="font-display text-2xl mb-4">Reclassificar artigos</h2>
          <label className="blog-field max-w-lg">
            Categoria de destino
            <select value={destination} onChange={(e) => setDestination(e.target.value)}>
              <option value="">Selecione</option>
              {data.categories
                .filter((c) => c.id !== reclassify)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-3 mt-5">
            <Button onClick={() => void move()} disabled={!destination || busy}>
              Reclassificar e excluir
            </Button>
            <Button variant="outline" onClick={() => setReclassify(null)}>
              Cancelar
            </Button>
          </div>
        </section>
      )}
      <div className="mt-8">
        {data.categories.map((c) => (
          <div
            key={c.id}
            className="border-b border-border py-5 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <h2 className="font-medium">{c.name}</h2>
              <p className="text-sm text-muted-foreground mt-1 break-all">{c.slug}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button
                variant="ghost"
                size="icon"
                title="Editar categoria"
                aria-label={`Editar ${c.name}`}
                onClick={() => {
                  setEditing(c.id);
                  setName(c.name);
                  setSlug(c.slug);
                }}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                disabled={busy}
                title="Excluir categoria"
                aria-label={`Excluir ${c.name}`}
                onClick={() => void remove(c.id)}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </EditorialShell>
  );
}
