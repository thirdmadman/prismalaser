import { useEffect, useRef, useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';

import type { OnChange, OnMount } from '@monaco-editor/react';
import type { editor, languages } from 'monaco-editor';
import { selectTheme } from '@/app/features/configs/configsSlice';
import { selectFileName, selectSchemaErrors, setText } from '@/app/features/editor/editorSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { config, language } from '@/shared/lib/monacoPrismaLanguage';

interface IEditorViewProps {
  value: string;
}

type IStandaloneCodeEditor = Parameters<OnMount>[0];

/**
 * The subset of the Monaco API this component consumes. The full namespace
 * type can't be imported here: the monaco-editor type declarations shipped
 * with the loader reference a subpath that doesn't resolve under this
 * project's TS settings, and the lint config bans both namespace imports and
 * `import()` type annotations. Keep in sync with actual usage below.
 */
interface IMonacoApi {
  MarkerSeverity: { Error: editor.IMarkerData['severity'] };
  editor: {
    setModelMarkers: (model: editor.ITextModel, owner: string, markers: Array<editor.IMarkerData>) => void;
  };
  languages: {
    register: (provider: { id: string }) => void;
    setLanguageConfiguration: (languageId: string, configuration: languages.LanguageConfiguration) => void;
    setMonarchTokensProvider: (languageId: string, provider: languages.IMonarchLanguage) => void;
  };
}

export function EditorView({ value }: IEditorViewProps) {
  const [monaco, setMonaco] = useState<IMonacoApi | null>(null);
  const fileName = useAppSelector(selectFileName);
  const dispatch = useAppDispatch();
  const editorRef = useRef<IStandaloneCodeEditor | null>(null);

  const schemaErrors = useAppSelector(selectSchemaErrors);
  const theme = useAppSelector(selectTheme);

  // Initialize Monaco with our own fully-caught promise. The library's
  // `useMonaco` hook derives an uncaught promise from its cancelable init, so
  // a remount while the CDN load is in flight (Fast Refresh / StrictMode)
  // surfaces the cancelation rejection as an unhandled rejection (dev overlay
  // "[object Object]"). Not cancelling on unmount keeps our promise resolved;
  // the `active` guard prevents setState after unmount.
  useEffect(() => {
    let active = true;
    loader
      .init()
      .then((instance) => {
        if (active) setMonaco(instance as IMonacoApi);
      })
      .catch((error: unknown) => {
        console.error('Monaco initialization failed:', error);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (!monaco || !editorRef) {
      return;
    }

    const model = editorRef.current?.getModel();

    if (model) {
      const markers = schemaErrors.map<editor.IMarkerData>((err) => ({
        message: err.reason,
        startLineNumber: Number(err.row),
        endLineNumber: Number(err.row),
        startColumn: 0,
        endColumn: 9999,
        severity: monaco.MarkerSeverity.Error,
      }));
      monaco.editor.setModelMarkers(model, 'prisma-validate', markers);
    }
  }, [monaco, schemaErrors]);

  useEffect(() => {
    if (monaco) {
      monaco.languages.register({ id: 'prisma' });
      monaco.languages.setLanguageConfiguration('prisma', config);
      monaco.languages.setMonarchTokensProvider('prisma', language);
    }
  }, [monaco]);

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
  };

  const handleEditorChange: OnChange = (value) => {
    dispatch(setText(value ?? ''));
  };

  return (
    <>
      <div className="h-8 px-6 py-1 text-sm bg-white dark:bg-neutral-900 text-gray-600 dark:text-gray-400 z-1">
        {fileName}
      </div>
      <Editor
        height="100dvh"
        language="prisma"
        theme={theme === 'light' ? 'light' : 'vs-dark'}
        loading="Loading..."
        path="schema.prisma"
        options={{
          minimap: { enabled: false },
          padding: {
            top: 14,
          },
          smoothScrolling: true,
          cursorSmoothCaretAnimation: 'on',
          scrollBeyondLastLine: false,
        }}
        value={value}
        onChange={handleEditorChange}
        onMount={handleEditorMount}
      />
    </>
  );
}
