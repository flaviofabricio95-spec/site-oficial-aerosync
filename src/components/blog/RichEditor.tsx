import { useEffect, type ChangeEvent } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
  type JSONContent,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  ImagePlus,
  Minus,
  Undo2,
  Redo2,
  Unlink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrivateImage } from "./ArticleContent";
function PrivateImageNode({ node }: NodeViewProps) {
  const src = String(node.attrs["src"] ?? "");
  return (
    <NodeViewWrapper>
      <PrivateImage
        path={src.replace("/api/public/blog/images/", "")}
        alt={String(node.attrs["alt"] ?? "")}
      />
    </NodeViewWrapper>
  );
}
const PrivateEditorImage = Image.extend({
  addNodeView() {
    return ReactNodeViewRenderer(PrivateImageNode);
  },
});
export function RichEditor({
  value,
  onChange,
  editable,
  upload,
}: {
  value: JSONContent;
  onChange: (v: JSONContent) => void;
  editable: boolean;
  upload: (file: File) => Promise<{ src: string; alt: string }>;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } }),
      PrivateEditorImage,
    ],
    content: value,
    immediatelyRender: false,
    editable,
    onUpdate: ({ editor: e }) => onChange(e.getJSON()),
  });
  useEffect(() => {
    editor?.setEditable(editable);
  }, [editable, editor]);
  useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold"),
      italic: e?.isActive("italic"),
      h2: e?.isActive("heading", { level: 2 }),
      h3: e?.isActive("heading", { level: 3 }),
      bullet: e?.isActive("bulletList"),
      ordered: e?.isActive("orderedList"),
      quote: e?.isActive("blockquote"),
    }),
  });
  if (!editor) return <div className="min-h-96 bg-muted" />;
  const tools = [
    {
      Icon: Bold,
      label: "Negrito",
      active: editor.isActive("bold"),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      Icon: Italic,
      label: "Itálico",
      active: editor.isActive("italic"),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      Icon: Heading2,
      label: "Título de seção",
      active: editor.isActive("heading", { level: 2 }),
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      Icon: Heading3,
      label: "Subtítulo de seção",
      active: editor.isActive("heading", { level: 3 }),
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      Icon: List,
      label: "Lista",
      active: editor.isActive("bulletList"),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      Icon: ListOrdered,
      label: "Lista numerada",
      active: editor.isActive("orderedList"),
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      Icon: Quote,
      label: "Citação",
      active: editor.isActive("blockquote"),
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      Icon: Minus,
      label: "Separador",
      active: false,
      run: () => editor.chain().focus().setHorizontalRule().run(),
    },
    {
      Icon: Undo2,
      label: "Desfazer",
      active: false,
      run: () => editor.chain().focus().undo().run(),
    },
    {
      Icon: Redo2,
      label: "Refazer",
      active: false,
      run: () => editor.chain().focus().redo().run(),
    },
  ];
  function addLink() {
    const url = window.prompt("Endereço do link (https://)");
    if (!url) return;
    if (!/^https?:\/\//.test(url)) {
      window.alert("Informe um endereço http ou https.");
      return;
    }
    editor?.chain().focus().setLink({ href: url }).run();
  }
  async function addImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const alt = window.prompt("Descreva a imagem para o texto alternativo");
    if (!alt?.trim()) {
      e.target.value = "";
      return;
    }
    const image = await upload(file);
    editor
      ?.chain()
      .focus()
      .setImage({ ...image, alt: alt.trim() })
      .run();
    e.target.value = "";
  }
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <div className="flex flex-wrap gap-1 border-b border-border p-2 bg-muted">
        {tools.map((t) => (
          <Button
            key={t.label}
            type="button"
            variant={t.active ? "secondary" : "ghost"}
            size="icon"
            aria-label={t.label}
            title={t.label}
            disabled={!editable}
            onClick={t.run}
          >
            <t.Icon />
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Inserir link"
          title="Inserir link"
          onClick={addLink}
          disabled={!editable}
        >
          <LinkIcon />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Remover link"
          title="Remover link"
          onClick={() => editor.chain().focus().unsetLink().run()}
          disabled={!editable}
        >
          <Unlink />
        </Button>
        <Button asChild type="button" variant="ghost" size="icon" title="Inserir imagem">
          <label
            aria-label="Inserir imagem"
            className={!editable ? "pointer-events-none opacity-50" : ""}
          >
            <ImagePlus />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={!editable}
              className="sr-only"
              onChange={(e) => void addImage(e).catch(() => {})}
            />
          </label>
        </Button>
      </div>
      <EditorContent editor={editor} className="article-prose" />
    </div>
  );
}
