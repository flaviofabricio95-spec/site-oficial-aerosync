import type { JSONContent } from "@tiptap/react";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
export const imageUrl = (path: string) => (path ? `/api/public/blog/images/${path}` : "");
export function PrivateImage({
  path,
  alt,
  className,
}: {
  path: string;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    let blobUrl = "";
    void supabase.storage
      .from("blog-images")
      .download(path)
      .then(({ data }) => {
        if (data && live) {
          blobUrl = URL.createObjectURL(data);
          setUrl(blobUrl);
        }
      });
    return () => {
      live = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [path]);
  return url ? (
    <img src={url} alt={alt} className={className} />
  ) : (
    <div className="bg-muted aspect-video animate-pulse" />
  );
}
function safeLink(url: unknown) {
  return typeof url === "string" && /^https?:\/\//.test(url) ? url : "#";
}
export function ArticleContent({
  content,
  privateImages = false,
}: {
  content: JSONContent;
  privateImages?: boolean;
}) {
  function render(node: JSONContent, index: number): ReactNode {
    const children = node.content?.map(render);
    const key = index;
    if (node.type === "text") {
      let text: ReactNode = node.text ?? "";
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") text = <strong>{text}</strong>;
        if (mark.type === "italic") text = <em>{text}</em>;
        if (mark.type === "link")
          text = (
            <a href={safeLink(mark.attrs?.["href"])} target="_blank" rel="noopener noreferrer">
              {text}
            </a>
          );
      }
      return <span key={key}>{text}</span>;
    }
    switch (node.type) {
      case "doc":
        return <div key={key}>{children}</div>;
      case "paragraph":
        return <p key={key}>{children}</p>;
      case "heading":
        return node.attrs?.["level"] === 3 ? (
          <h3 key={key}>{children}</h3>
        ) : (
          <h2 key={key}>{children}</h2>
        );
      case "bulletList":
        return <ul key={key}>{children}</ul>;
      case "orderedList":
        return <ol key={key}>{children}</ol>;
      case "listItem":
        return <li key={key}>{children}</li>;
      case "blockquote":
        return <blockquote key={key}>{children}</blockquote>;
      case "horizontalRule":
        return <hr key={key} />;
      case "hardBreak":
        return <br key={key} />;
      case "codeBlock":
        return (
          <pre key={key}>
            <code>{children}</code>
          </pre>
        );
      case "image": {
        const src = node.attrs?.["src"];
        if (
          typeof src !== "string" ||
          !/^\/api\/public\/blog\/images\/[a-f0-9-]+\/[a-zA-Z0-9.-]+$/.test(src)
        )
          return null;
        const alt = String(node.attrs?.["alt"] ?? "");
        return privateImages ? (
          <PrivateImage key={key} path={src.replace("/api/public/blog/images/", "")} alt={alt} />
        ) : (
          <img key={key} src={src} alt={alt} loading="lazy" />
        );
      }
      default:
        return <span key={key}>{children}</span>;
    }
  }
  return <div className="article-prose">{render(content, 0)}</div>;
}
