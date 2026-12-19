import { useLayoutEffect, type RefObject } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link2,
  Undo2,
  Redo2,
  RemoveFormatting,
} from 'lucide-react';

const controls = [
  { label: 'Bold', icon: Bold, command: 'bold' },
  { label: 'Italic', icon: Italic, command: 'italic' },
  { label: 'Underline', icon: Underline, command: 'underline' },
  { label: 'Heading 2', icon: Heading2, command: 'formatBlock', value: 'h2' },
  { label: 'Heading 3', icon: Heading3, command: 'formatBlock', value: 'h3' },
  { label: 'Bulleted list', icon: List, command: 'insertUnorderedList' },
  { label: 'Numbered list', icon: ListOrdered, command: 'insertOrderedList' },
  { label: 'Quote', icon: Quote, command: 'formatBlock', value: 'blockquote' },
  { label: 'Insert link', icon: Link2, command: 'createLink' },
  { label: 'Undo', icon: Undo2, command: 'undo' },
  { label: 'Redo', icon: Redo2, command: 'redo' },
  {
    label: 'Clear formatting',
    icon: RemoveFormatting,
    command: 'removeFormat',
  },
];

export default function NewsEditor({
  editor,
  content,
  summary,
}: {
  editor: RefObject<HTMLDivElement | null>;
  content?: string;
  summary?: string;
}) {
  useLayoutEffect(() => {
    const element = editor.current;
    if (!element) return;
    if (content) {
      const template = document.createElement('template');
      template.innerHTML = content;
      element.replaceChildren(template.content);
    } else {
      const paragraphs = summary?.split(/\r?\n/) ?? [];
      element.replaceChildren(
        ...paragraphs.map((text) => {
          const paragraph = document.createElement('p');
          paragraph.textContent = text;
          return paragraph;
        }),
      );
    }
  }, [editor, content, summary]);

  function format(command: string, value?: string) {
    const element = editor.current;
    if (!element) return;
    element.focus();
    if (command === 'createLink') {
      const url = window.prompt('Enter an HTTPS or HTTP link')?.trim();
      if (!url || !/^https?:\/\//i.test(url)) return;
      if (window.getSelection()?.isCollapsed) {
        const link = document.createElement('a');
        link.href = url;
        link.textContent = url;
        document.execCommand('insertHTML', false, link.outerHTML);
        return;
      }
      value = url;
    }
    document.execCommand(command, false, value);
  }

  return (
    <div className="news-editor">
      <div id="news-content-label">Content</div>
      <div className="news-editor-frame">
        <div
          className="news-editor-tools"
          role="group"
          aria-label="Text formatting"
        >
          {controls.map(({ label, icon: Icon, command, value }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              title={label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => format(command, value)}
            >
              <Icon size={17} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div
          ref={editor}
          className="news-editor-input news-body"
          contentEditable
          role="textbox"
          aria-labelledby="news-content-label"
          aria-multiline="true"
          aria-required="true"
          onPaste={(event) => {
            event.preventDefault();
            document.execCommand(
              'insertText',
              false,
              event.clipboardData.getData('text/plain'),
            );
          }}
          onDrop={(event) => event.preventDefault()}
        />
      </div>
    </div>
  );
}
