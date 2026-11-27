import { queryOptions } from "@tanstack/react-query";
import { getBlog, getArticle, getEditorial, editArticle, getMembers } from "./blog.functions";
export const blogQuery = (data: { q: string; category: string; page: number }) =>
  queryOptions({ queryKey: ["blog", data], queryFn: () => getBlog({ data }) });
export const articleQuery = (slug: string) =>
  queryOptions({ queryKey: ["article", slug], queryFn: () => getArticle({ data: { slug } }) });
export const editorialQuery = (data: {
  q: string;
  status: string;
  category: string;
  author: string;
  created: string;
  published: string;
  page: number;
}) => queryOptions({ queryKey: ["editorial", data], queryFn: () => getEditorial({ data }) });
export const editQuery = (id: string) =>
  queryOptions({ queryKey: ["edit-article", id], queryFn: () => editArticle({ data: { id } }), staleTime: Infinity });
export const membersQuery = queryOptions({
  queryKey: ["blog-members"],
  queryFn: () => getMembers(),
});
