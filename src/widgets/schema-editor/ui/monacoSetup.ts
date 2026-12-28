import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';

// Self-hosted Monaco (Phase 4): bundle the editor and its base worker through
// Vite instead of @monaco-editor/react's default CDN loader — no third-party
// runtime fetch, and EditorView is lazy-loaded (SchemaEditor), so monaco lands
// in its own content-hashed chunk instead of the initial bundle.

interface IMonacoGlobal {
  MonacoEnvironment?: monaco.Environment;
}

(self as unknown as IMonacoGlobal).MonacoEnvironment = {
  // Only the base editor worker is needed: the custom 'prisma' language is
  // Monarch-tokenized, with no language-service workers registered.
  getWorker: () => new editorWorker(),
};

loader.config({ monaco });

export { monaco };
