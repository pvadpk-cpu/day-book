import { useEffect, useRef } from 'react';
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Underline,
} from 'lucide-react';
import { plainTextToHtml, sanitizeRichHtml } from '../utils/richTextUtils';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

interface ToolbarButton {
  label: string;
  icon: typeof Bold;
  action: () => void;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write freely about today, what stood out, or what you want to remember...',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastHtmlRef = useRef<string>(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastHtmlRef.current) {
      const sanitized = sanitizeRichHtml(value);
      el.innerHTML = sanitized;
      lastHtmlRef.current = sanitized;
    }
  }, [value]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(value);
    if (el.innerHTML !== sanitized) {
      el.innerHTML = sanitized;
      lastHtmlRef.current = sanitized;
    }
    // Mount initialization
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncValue = () => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(el.innerHTML);
    lastHtmlRef.current = sanitized;
    onChange(sanitized);
  };

  const runCommand = (command: string, commandValue?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, commandValue);
    syncValue();
  };

  const toggleBlock = (tag: 'h2' | 'h3' | 'blockquote' | 'p') => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const current = document.queryCommandValue('formatBlock');
    const normalized = typeof current === 'string' ? current.toLowerCase().replace(/[<>]/g, '') : '';
    const nextTag = normalized === tag ? 'p' : tag;
    document.execCommand('formatBlock', false, nextTag);
    syncValue();
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const text = event.clipboardData.getData('text/plain');
    if (!text) return;
    const html = sanitizeRichHtml(plainTextToHtml(text));
    document.execCommand('insertHTML', false, html);
    syncValue();
  };

  const toolbarButtons: ToolbarButton[] = [
    { label: 'Bold', icon: Bold, action: () => runCommand('bold') },
    { label: 'Italic', icon: Italic, action: () => runCommand('italic') },
    { label: 'Underline', icon: Underline, action: () => runCommand('underline') },
    { label: 'Heading', icon: Heading2, action: () => toggleBlock('h2') },
    { label: 'Subheading', icon: Heading3, action: () => toggleBlock('h3') },
    { label: 'Quote', icon: Quote, action: () => toggleBlock('blockquote') },
    { label: 'Bullet list', icon: List, action: () => runCommand('insertUnorderedList') },
    { label: 'Numbered list', icon: ListOrdered, action: () => runCommand('insertOrderedList') },
    { label: 'Insert divider', icon: Minus, action: () => runCommand('insertHorizontalRule') },
  ];

  return (
    <div className="rounded-lg border border-[#DDD6C8] bg-[#FCFBF8]">
      <div
        role="toolbar"
        aria-label="Formatting options"
        className="flex flex-wrap items-center gap-1 border-b border-[#ECE7DC] bg-[#F7F4ED] px-2.5 py-2"
      >
        {toolbarButtons.map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              onMouseDown={(e) => {
                // Keep editor focus/selection active when clicking toolbar button
                e.preventDefault();
                btn.action();
              }}
              aria-label={btn.label}
              title={btn.label}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#59534B] transition-colors hover:bg-[#ECE7DC] hover:text-[#201E1B]"
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Diary entry content"
        data-placeholder={placeholder}
        onInput={syncValue}
        onBlur={syncValue}
        onPaste={handlePaste}
        className="editorial-prose editorial-editor min-h-[260px] w-full rounded-b-lg px-5 py-4 focus:outline-none sm:px-6 sm:py-5"
      />
    </div>
  );
}
