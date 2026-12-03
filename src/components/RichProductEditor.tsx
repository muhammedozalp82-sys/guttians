import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  Table,
  Video,
} from 'lucide-react';

interface RichProductEditorProps {
  value: string;
  onChange: (html: string) => void;
  adminToken: string;
  lang: string;
}

export function RichProductEditor({ value, onChange, adminToken, lang }: RichProductEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [showVideoInput, setShowVideoInput] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const isTr = lang === 'tr';

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== (value || '')) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value, sourceMode]);

  const syncFromEditor = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const execCmd = (cmd: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    syncFromEditor();
  };

  const insertHtmlAtCursor = (html: string) => {
    if (sourceMode) {
      onChange(`${value || ''}\n${html}`);
      return;
    }
    editorRef.current?.focus();
    document.execCommand('insertHTML', false, html);
    syncFromEditor();
  };

  const uploadFileToServer = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      if (!res.ok) return null;
      const payload = (await res.json()) as { url?: string };
      return payload.url || null;
    } finally {
      setUploading(false);
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const url = await uploadFileToServer(file);
      if (url) {
        insertHtmlAtCursor(`<p><img src="${url}" alt="GUTTIANS detail" /></p>`);
      }
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItems = items.filter((item) => item.type.startsWith('image/'));
    if (imageItems.length > 0) {
      e.preventDefault();
      const files = imageItems.map((i) => i.getAsFile()).filter((f): f is File => Boolean(f));
      await handleFiles(files);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const hasImages = Array.from(files).some((f) => f.type.startsWith('image/'));
      if (hasImages) {
        e.preventDefault();
        await handleFiles(files);
      }
    }
  };

  const insertSizeTable = () => {
    insertHtmlAtCursor(
      `<table><thead><tr><th>${isTr ? 'Beden' : 'Size'}</th><th>${isTr ? 'Göğüs' : 'Bust'}</th><th>${isTr ? 'Bel' : 'Waist'}</th></tr></thead><tbody><tr><td>S</td><td>86 cm</td><td>68 cm</td></tr><tr><td>M</td><td>90 cm</td><td>72 cm</td></tr></tbody></table><p></p>`
    );
  };

  const handleInsertLink = () => {
    if (!linkUrl.trim()) return;
    const clean = linkUrl.trim();
    execCmd('createLink', clean.startsWith('http') || clean.startsWith('/') ? clean : `https://${clean}`);
    setLinkUrl('');
    setShowLinkInput(false);
  };

  const handleInsertVideo = () => {
    const raw = videoUrl.trim();
    if (!raw) return;
    let embedUrl = raw;
    const ytMatch = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(raw);
    if (ytMatch?.[1]) {
      embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}`;
    }
    insertHtmlAtCursor(
      `<div class="aspect-video my-4"><iframe src="${embedUrl}" title="GUTTIANS Video" frameborder="0" allowfullscreen style="width:100%;height:320px;"></iframe></div><p></p>`
    );
    setVideoUrl('');
    setShowVideoInput(false);
  };

  return (
    <div className="border border-[var(--g-border)] bg-[var(--g-canvas)]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 p-2 border-b border-[var(--g-border)] bg-[var(--g-surface)] text-xs">
        <button
          type="button"
          onClick={() => execCmd('formatBlock', 'h2')}
          title="H2"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('formatBlock', 'h3')}
          title="H3"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <Heading3 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('bold')}
          title="Bold"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('italic')}
          title="Italic"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('insertUnorderedList')}
          title="List"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyLeft')}
          title="Align Left"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => execCmd('justifyCenter')}
          title="Align Center"
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={insertSizeTable}
          title={isTr ? 'Tablo Ekle' : 'Insert Table'}
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <Table className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowLinkInput((v) => !v)}
          title={isTr ? 'Bağlantı Ekle' : 'Insert Link'}
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <LinkIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowVideoInput((v) => !v)}
          title={isTr ? 'Video / YouTube Ekle' : 'Embed Video'}
          className="p-1.5 hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
        >
          <Video className="w-3.5 h-3.5" />
        </button>
        <label
          title={isTr ? 'Görsel Yükle (veya Ctrl+V / Sürükle)' : 'Upload Image'}
          className="inline-flex items-center gap-1 px-2 py-1 border border-[var(--g-border)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer text-[11px]"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{uploading ? '...' : isTr ? 'Görsel Ekle' : 'Image'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>

        <button
          type="button"
          onClick={() => setSourceMode((v) => !v)}
          className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--g-border)] text-[10px] uppercase tracking-[0.14em] cursor-pointer ${
            sourceMode ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : ''
          }`}
        >
          <Code className="w-3 h-3" />
          <span>{sourceMode ? 'WYSIWYG' : 'HTML'}</span>
        </button>
      </div>

      {showLinkInput && (
        <div className="p-2 border-b border-[var(--g-border)] bg-[var(--g-surface-alt)] flex gap-2 text-xs">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://guttians.com/..."
            className="flex-1 px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
          />
          <button
            type="button"
            onClick={handleInsertLink}
            className="px-3 py-1 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.12em] cursor-pointer"
          >
            {isTr ? 'Ekle' : 'Insert'}
          </button>
        </div>
      )}

      {showVideoInput && (
        <div className="p-2 border-b border-[var(--g-border)] bg-[var(--g-surface-alt)] flex gap-2 text-xs">
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="YouTube URL or embed URL"
            className="flex-1 px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
          />
          <button
            type="button"
            onClick={handleInsertVideo}
            className="px-3 py-1 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.12em] cursor-pointer"
          >
            {isTr ? 'Yerleştir' : 'Embed'}
          </button>
        </div>
      )}

      {sourceMode ? (
        <textarea
          rows={9}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full p-3 bg-[var(--g-canvas)] text-[var(--g-text)] font-mono text-xs focus:outline-none"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={syncFromEditor}
          onPaste={handlePaste}
          onDrop={handleDrop}
          className="min-h-[200px] p-4 guttians-rich-html text-sm focus:outline-none"
        />
      )}
      <p className="px-3 py-1.5 border-t border-[var(--g-border)] bg-[var(--g-surface)] text-[10px] text-[var(--g-muted)]">
        {isTr
          ? 'İpucu: Görselleri doğrudan editöre yapıştırabilir (Ctrl+V) veya sürükleyip bırakabilirsiniz.'
          : 'Tip: Paste (Ctrl+V) or drag & drop images directly into the editor.'}
      </p>
    </div>
  );
}
