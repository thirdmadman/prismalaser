import { monaco } from './monacoSetup';
import { getCompletions } from '@/shared/lib/prismaWasm/completion';

// LSP CompletionItemKind numbers (what the WASM engine returns) mapped onto
// Monaco's enum; unknown kinds fall back to Text.
const KIND_MAP: Record<number, monaco.languages.CompletionItemKind> = {
  1: monaco.languages.CompletionItemKind.Text,
  2: monaco.languages.CompletionItemKind.Method,
  3: monaco.languages.CompletionItemKind.Function,
  4: monaco.languages.CompletionItemKind.Constructor,
  5: monaco.languages.CompletionItemKind.Field,
  6: monaco.languages.CompletionItemKind.Variable,
  7: monaco.languages.CompletionItemKind.Class,
  8: monaco.languages.CompletionItemKind.Interface,
  9: monaco.languages.CompletionItemKind.Module,
  10: monaco.languages.CompletionItemKind.Property,
  13: monaco.languages.CompletionItemKind.Enum,
  14: monaco.languages.CompletionItemKind.Keyword,
  21: monaco.languages.CompletionItemKind.EnumMember,
  22: monaco.languages.CompletionItemKind.Constant,
};

/**
 * Monaco completion provider for the custom 'prisma' language, backed by the
 * vendored WASM engine (see @/shared/lib/prismaWasm/completion). The surface is
 * intentionally narrow (referential actions, datasource property names) —
 * richer completions would need the language server's TypeScript layer
 * (prisma-wasm-test/HANDOFF.md §4.4). Callers dispose via the returned handle.
 */
export const registerPrismaCompletions = () =>
  monaco.languages.registerCompletionItemProvider('prisma', {
    triggerCharacters: [' ', ':', '@', '.'],
    provideCompletionItems: async (model, position) => {
      const list = await getCompletions(model.getValue(), position.lineNumber, position.column);
      const word = model.getWordAtPosition(position);
      const range = word
        ? new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)
        : new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column);

      return {
        isIncomplete: list.isIncomplete,
        suggestions: list.items.map((item) => ({
          label: item.label,
          kind: KIND_MAP[item.kind ?? 1] ?? monaco.languages.CompletionItemKind.Text,
          detail: item.detail,
          documentation: item.documentation,
          insertText: item.label,
          range,
        })),
      };
    },
  });
