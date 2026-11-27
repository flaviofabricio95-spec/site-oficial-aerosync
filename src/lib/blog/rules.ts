export const STATUSES = {
  draft: "Rascunho",
  pending: "Aguardando aprovação",
  review: "Em revisão",
  needs_changes: "Necessita de ajustes",
  approved: "Aprovado",
  scheduled: "Agendado",
  published: "Publicado",
  archived: "Arquivado",
} as const;
export type Status = keyof typeof STATUSES;
export function canEdit(role: string, active: boolean, owner: boolean, status: string) {
  return (
    active &&
    (role === "admin" ||
      (role === "author" && owner && ["draft", "needs_changes"].includes(status)))
  );
}
export function isPublished(status: string, publishAt: string | null, now: number) {
  return (
    ["published", "scheduled"].includes(status) &&
    publishAt !== null &&
    Date.parse(publishAt) <= now
  );
}
export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
