// IntelliJ-style editor themes: Darcula (dark) and IntelliJ Light.
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

function chrome(c, dark) {
  return EditorView.theme({
    "&": { color: c.fg, backgroundColor: c.bg, height: "100%" },
    ".cm-content": { caretColor: c.caret, fontFamily: "var(--mono)", padding: "6px 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: c.caret, borderLeftWidth: "2px" },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": { backgroundColor: c.selection },
    ".cm-activeLine": { backgroundColor: c.activeLine },
    ".cm-gutters": { backgroundColor: c.gutterBg, color: c.gutterFg, border: "none", borderRight: `1px solid ${c.gutterBorder}` },
    ".cm-activeLineGutter": { backgroundColor: c.activeLine, color: c.gutterActive },
    ".cm-lineNumbers .cm-gutterElement": { padding: "0 8px 0 10px", minWidth: "28px" },
    ".cm-foldPlaceholder": { backgroundColor: c.fold, border: "none", color: c.fg },
    "&.cm-focused .cm-matchingBracket": { backgroundColor: c.bracketBg, color: c.bracketFg, outline: "none" },
    "&.cm-focused .cm-nonmatchingBracket": { backgroundColor: c.badBracket },
    ".cm-searchMatch": { backgroundColor: c.search },
    ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: c.searchSel },
    ".cm-selectionMatch": { backgroundColor: c.selMatch },
    ".cm-tooltip": { backgroundColor: c.popup, color: c.fg, border: `1px solid ${c.popupBorder}`, borderRadius: "6px", boxShadow: dark ? "0 6px 24px rgba(0,0,0,.55)" : "0 6px 24px rgba(0,0,0,.18)" },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: c.popupSel, color: c.popupSelFg },
    ".cm-completionDetail": { color: c.muted, fontStyle: "normal", marginLeft: "2px" },
    ".cm-completionMatchedText": { textDecoration: "none", color: c.match, fontWeight: "600" },
    ".cm-panels": { backgroundColor: c.gutterBg, color: c.fg },
    ".cm-panels.cm-panels-top": { borderBottom: `1px solid ${c.gutterBorder}` },
    ".cm-panel input, .cm-panel button": { color: c.fg },
    ".cm-lintRange-error": { backgroundImage: "none", textDecoration: `underline wavy ${c.error}`, textUnderlineOffset: "3px" },
    ".cm-lintRange-warning": { backgroundImage: "none", textDecoration: `underline wavy ${c.warning}`, textUnderlineOffset: "3px" },
    ".cm-diagnostic-error": { borderLeft: `4px solid ${c.error}` },
    ".cm-diagnostic-warning": { borderLeft: `4px solid ${c.warning}` },
    ".cm-lint-marker-error": { content: "none" },
  }, { dark });
}

const DARCULA = {
  bg: "#2B2B2B", fg: "#A9B7C6", caret: "#BBBBBB", selection: "#214283", activeLine: "#323232",
  gutterBg: "#313335", gutterFg: "#606366", gutterBorder: "#3C3F41", gutterActive: "#A4A3A3", fold: "#3A3A3A",
  bracketBg: "#3B514D", bracketFg: "#FFEF28", badBracket: "#7F2B2B", search: "#32593D", searchSel: "#155221",
  selMatch: "#344134", popup: "#3C3F41", popupBorder: "#515151", popupSel: "#0D293E", popupSelFg: "#FFFFFF",
  muted: "#8C8C8C", match: "#5FB6E8", error: "#FF6B68", warning: "#D9A343",
};
const LIGHT = {
  bg: "#FFFFFF", fg: "#080808", caret: "#000000", selection: "#A6D2FF", activeLine: "#FCFAED",
  gutterBg: "#FFFFFF", gutterFg: "#ADADAD", gutterBorder: "#EBECF0", gutterActive: "#767A8A", fold: "#E9F5E6",
  bracketBg: "#93D9D9", bracketFg: "#080808", badBracket: "#F7C6C6", search: "#F6D07B", searchSel: "#E1C27A",
  selMatch: "#EDEBFC", popup: "#FFFFFF", popupBorder: "#C9CCD6", popupSel: "#D5E1FF", popupSelFg: "#000000",
  muted: "#8C8C8C", match: "#0B57D0", error: "#F50000", warning: "#C29E4A",
};

const darculaHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword, t.modifier, t.self, t.null, t.bool], color: "#CC7832" },
  { tag: t.self, color: "#94558D" },
  { tag: [t.string, t.special(t.string), t.character], color: "#6A8759" },
  { tag: t.escape, color: "#CC7832" },
  { tag: [t.number, t.integer, t.float], color: "#6897BB" },
  { tag: [t.lineComment, t.blockComment], color: "#808080" },
  { tag: t.docComment, color: "#629755", fontStyle: "italic" },
  { tag: [t.function(t.definition(t.variableName)), t.definition(t.function(t.variableName))], color: "#FFC66D" },
  { tag: t.function(t.propertyName), color: "#A9B7C6" },
  { tag: [t.propertyName, t.attributeName], color: "#9876AA" },
  { tag: t.annotation, color: "#BBB529" },
  { tag: t.meta, color: "#BBB529" },
  { tag: [t.typeName, t.className, t.namespace], color: "#A9B7C6" },
  { tag: t.standard(t.variableName), color: "#8888C6" },
  { tag: [t.constant(t.variableName), t.special(t.variableName)], color: "#9876AA", fontStyle: "italic" },
  { tag: t.operator, color: "#A9B7C6" },
  { tag: t.invalid, color: "#FF6B68" },
]);

const lightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword, t.modifier, t.null, t.bool], color: "#0033B3" },
  { tag: t.self, color: "#94558D" },
  { tag: [t.string, t.special(t.string), t.character], color: "#067D17" },
  { tag: t.escape, color: "#0037A6" },
  { tag: [t.number, t.integer, t.float], color: "#1750EB" },
  { tag: [t.lineComment, t.blockComment], color: "#8C8C8C", fontStyle: "italic" },
  { tag: t.docComment, color: "#8C8C8C", fontStyle: "italic" },
  { tag: [t.function(t.definition(t.variableName)), t.definition(t.function(t.variableName))], color: "#00627A" },
  { tag: [t.propertyName, t.attributeName], color: "#871094" },
  { tag: t.annotation, color: "#9E880D" },
  { tag: t.meta, color: "#9E880D" },
  { tag: [t.typeName, t.className, t.namespace], color: "#000000" },
  { tag: t.standard(t.variableName), color: "#000080" },
  { tag: [t.constant(t.variableName), t.special(t.variableName)], color: "#871094", fontStyle: "italic" },
  { tag: t.invalid, color: "#F50000" },
]);

export const darcula = [chrome(DARCULA, true), syntaxHighlighting(darculaHighlight)];
export const intellijLight = [chrome(LIGHT, false), syntaxHighlighting(lightHighlight)];
