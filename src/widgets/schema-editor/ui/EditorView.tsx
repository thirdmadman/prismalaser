import { useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';

import { monaco } from './monacoSetup';
import { registerPrismaCompletions } from './prismaCompletions';
import type { OnChange, OnMount } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { selectTheme } from '@/app/features/configs/configsSlice';
import { selectFileName, selectSchemaErrors, setText } from '@/app/features/editor/editorSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { config, language } from '@/shared/lib/monacoPrismaLanguage';

interface IEditorViewProps {
  value: string;
}

type IStandaloneCodeEditor = Parameters<OnMount>[0];

/**
 * The Monaco editor pane. Lazy-loaded (see SchemaEditor) together with the
 * self-hosted monaco bundle wired in ./monacoSetup.
 */
export default function EditorView({ value }: IEditorViewProps) {
  const fileName = useAppSelector(selectFileName);
  const dispatch = useAppDispatch();
  const editorRef = useRef<IStandaloneCodeEditor | null>(null);

  const schemaErrors = useAppSelector(selectSchemaErrors);
  const theme = useAppSelector(selectTheme);

  useEffect(() => {
    monaco.languages.register({ id: 'prisma' });
    monaco.languages.setLanguageConfiguration('prisma', config);
    monaco.languages.setMonarchTokensProvider('prisma', language);
    const completions = registerPrismaCompletions();
    return () => {
      completions.dispose();
    };
  }, []);

  useEffect(() => {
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
  }, [schemaErrors]);

  const handleEditorMount: OnMount = (editorInstance) => {
    editorRef.current = editorInstance;
  };

  const handleEditorChange: OnChange = (newValue) => {
    dispatch(setText(newValue ?? ''));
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
