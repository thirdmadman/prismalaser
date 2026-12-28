import { Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import closeIcon from '@iconify/icons-gg/close-o';
import { Icon } from '@iconify/react';
import LZString from 'lz-string';
import { useLocalStorage } from 'react-use';

import ProblemsPanel from './ProblemsPanel';
import { ResizeHandle } from './ResizeHandle';
import { selectSchemaEditorWidth, setSchemaEditorWidth } from '@/app/features/configs/configsSlice';
import { selectSchemaErrors, selectStatus, selectText, setFileName, setText } from '@/app/features/editor/editorSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { INITIAL_PLACEHOLDER_SCHEMA } from '@/shared/config';

// Lazy-loaded together with the self-hosted monaco bundle (./monacoSetup) so
// the editor chunk stays out of the initial bundle.
const EditorView = lazy(() => import('./EditorView'));

const MIN_WIDTH = 250;
const MAX_WIDTH = 1200;
const DEFAULT_WIDTH = 640;
const EDITOR_WIDTH_LOCAL_STORAGE_KEY = 'Prismalaser.schemaEditorWidth';
const EDITOR_SCHEMA_COMPRESSED_LOCAL_STORAGE_KEY = 'Prismalaser.schemaCompressed';
const XL_BREAKPOINT = 1280; // Tailwind's xl breakpoint

const XL_QUERY = `(min-width: ${String(XL_BREAKPOINT)}px)`;

const subscribeToXL = (onStoreChange: () => void) => {
  const mql = window.matchMedia(XL_QUERY);
  mql.addEventListener('change', onStoreChange);
  return () => {
    mql.removeEventListener('change', onStoreChange);
  };
};

const getXLSnapshot = () => window.matchMedia(XL_QUERY).matches;

const subscribeToNothing = () => () => undefined;

const getMountedSnapshot = () => true;

const getUnmountedSnapshot = () => false;

export default function SchemaEditor() {
  // Hydration-aware flags via useSyncExternalStore (no setState-in-effect needed):
  // server snapshot is false, client snapshot reflects the real state.
  const isMounted = useSyncExternalStore(subscribeToNothing, getMountedSnapshot, getUnmountedSnapshot);
  const isXL = useSyncExternalStore(subscribeToXL, getXLSnapshot, getUnmountedSnapshot);
  const widthInitializedRef = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);
  const [savedEditorWidth, saveEditorWidth] = useLocalStorage<number | null>(EDITOR_WIDTH_LOCAL_STORAGE_KEY, null);
  const [storedText] = useLocalStorage<string>(EDITOR_SCHEMA_COMPRESSED_LOCAL_STORAGE_KEY, INITIAL_PLACEHOLDER_SCHEMA, {
    raw: true,
  });

  const dispatch = useAppDispatch();
  const sourceText = useAppSelector(selectText);
  const status = useAppSelector(selectStatus);
  const schemaErrorsCount = useAppSelector(selectSchemaErrors).length;
  const editorWidth = useAppSelector(selectSchemaEditorWidth);
  const [isDragOver, setIsDragOver] = useState(false);

  // Initialize Redux from useLocalStorage on mount
  useEffect(() => {
    if (widthInitializedRef.current) {
      return;
    }
    widthInitializedRef.current = true;

    const width = savedEditorWidth ?? null;
    if (width !== null) {
      const clamped = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
      dispatch(setSchemaEditorWidth(clamped));
    }
  }, [dispatch, savedEditorWidth]);

  useEffect(() => {
    let decompressedString = null;
    if (!!storedText && storedText !== INITIAL_PLACEHOLDER_SCHEMA) {
      decompressedString = LZString.decompress(storedText);
    }

    dispatch(setText(decompressedString ?? storedText ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only init: read the stored schema once; re-running on later storedText changes would clobber live edits
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);

    if (params.has('data')) {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const data = params.get('data')!;
      const decompressed = LZString.decompressFromEncodedURIComponent(data);

      dispatch(setText(decompressed));
    }
  }, [dispatch]);

  return (
    // `nokey` is load-bearing: React Flow's global key handlers (panActivationKeyCode
    // defaults to Space, plus Backspace/Delete) only treat input/textarea/contenteditable/
    // .nokey targets as typing. Monaco on Chromium types through EditContext
    // (div.native-edit-context), which matches none of those, so without .nokey
    // React Flow preventDefaults Space and the editor swallows spaces (xyflow#5037).
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- drop target; the keyboard-accessible equivalent is File > Open file…
    <section
      ref={sectionRef}
      className="nokey relative flex shrink-0 flex-col items-start border-r-2 bg-neutral-100 dark:border-neutral-600 dark:bg-neutral-800 dark:text-gray-400 xl:max-h-full"
      style={{
        ...(isMounted && isXL ? { width: editorWidth ?? DEFAULT_WIDTH } : { width: '100%' }),
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = e.dataTransfer.files;
        if (files.length === 0) {
          return;
        }
        const file = files[0];
        void file.text().then((fileText) => {
          dispatch(setText(fileText));
          dispatch(setFileName(file.name));
        });
      }}
    >
      <Suspense
        fallback={
          <div className="flex h-[100dvh] w-full items-center justify-center text-sm text-gray-500 dark:text-gray-400">
            Loading editor…
          </div>
        }
      >
        <EditorView value={sourceText} />
      </Suspense>

      {isXL && (
        <div className="hidden xl:block">
          <ResizeHandle
            sectionRef={sectionRef}
            minWidth={MIN_WIDTH}
            maxWidth={MAX_WIDTH}
            currentWidth={editorWidth ?? DEFAULT_WIDTH}
            onWidthChange={(width: number) => {
              dispatch(setSchemaEditorWidth(width));
            }}
            onWidthCommit={(width: number) => {
              dispatch(setSchemaEditorWidth(width));
              saveEditorWidth(width);
            }}
          />
        </div>
      )}

      {status === 'failed' && schemaErrorsCount === 0 && (
        <div className="absolute right-4 bottom-4 w-8 h-8">
          <Icon icon={closeIcon} color="#FF0000" width={32} height={32} />
        </div>
      )}

      <ProblemsPanel />

      {status === 'loading' ? (
        <div className="absolute w-8 h-8 border-2 border-b-0 border-l-0 border-blue-500 rounded-full right-4 bottom-4 animate-spin" />
      ) : null}

      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/60 text-lg font-semibold text-white">
          Drop schema.prisma
        </div>
      )}
    </section>
  );
}
