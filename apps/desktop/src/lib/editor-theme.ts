import { HighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { EditorView } from "@codemirror/view"
import { tags } from "@lezer/highlight"

const editorTheme = EditorView.theme({
  "&": {
    borderRadius: "var(--radius)",
    backgroundColor: "var(--bg-soft)",
    color: "var(--text)",
    fontFamily: "var(--mono)",
    fontSize: "var(--code-size, 12px)",
    minHeight: "132px",
  },
  "&.cm-focused": {
    outline: "none",
  },
  ".cm-scroller": {
    padding: "10px 0",
    fontFamily: "var(--mono)",
    lineHeight: "1.65",
  },
  ".cm-content": {
    padding: "0 16px",
    caretColor: "var(--text)",
  },
  ".cm-line": {
    padding: "0 2px",
  },
  ".cm-gutters": {
    border: "none",
    backgroundColor: "transparent",
    color: "var(--text-faint)",
  },
  ".cm-activeLine": {
    backgroundColor: "var(--bg-hover)",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "transparent",
  },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "var(--text)",
  },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": {
    backgroundColor: "var(--accent-ring)",
  },
  ".cm-tooltip": {
    border: "none",
    borderRadius: "var(--radius-sm)",
    backgroundColor: "var(--bg)",
  },
  ".cm-panels": {
    backgroundColor: "var(--bg-soft)",
    color: "var(--text)",
  },
})

const highlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--syntax-keyword)", fontWeight: "600" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--syntax-string)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--syntax-number)" },
  {
    tag: [tags.comment, tags.lineComment, tags.blockComment],
    color: "var(--syntax-comment)",
    fontStyle: "italic",
  },
  {
    tag: [tags.function(tags.variableName), tags.standard(tags.name)],
    color: "var(--syntax-function)",
  },
  { tag: [tags.operator, tags.punctuation], color: "var(--syntax-operator)" },
  { tag: [tags.typeName, tags.className], color: "var(--syntax-type)" },
  { tag: [tags.variableName, tags.name], color: "var(--text)" },
  { tag: tags.invalid, color: "var(--danger)" },
])

/** CodeMirror theme driven by the active Carcaj CSS variables. */
export const carcajEditorTheme = [editorTheme, syntaxHighlighting(highlightStyle)]
