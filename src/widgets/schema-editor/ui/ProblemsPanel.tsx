import { useState } from 'react';

import { requestReveal, selectSchemaErrors } from '@/app/features/editor/editorSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';

// The `gg` icon pack ships no warning glyph, so the triangle is inline (no new dep).
const WarningIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M9.401 3.003c1.155-2 4.043-2 5.198 0l7.355 12.748c1.155 2-.29 4.5-2.6 4.5H4.646c-2.31 0-3.755-2.5-2.6-4.5L9.4 3.003ZM12 8.25a.75.75 0 0 1 .75.75v3.75a.75.75 0 0 1-1.5 0V9a.75.75 0 0 1 .75-.75Zm0 8.25a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z"
      clipRule="evenodd"
    />
  </svg>
);

/**
 * Collapsible bottom-right widget listing the schema validation errors. Each
 * entry jumps the editor to the offending line (the engine's row markers);
 * rows that don't parse as line numbers render disabled.
 */
export default function ProblemsPanel() {
  const dispatch = useAppDispatch();
  const schemaErrors = useAppSelector(selectSchemaErrors);
  const [isOpen, setIsOpen] = useState(false);

  if (schemaErrors.length === 0) {
    return null;
  }

  return (
    <div className="absolute right-4 bottom-4 z-20 flex flex-col items-end gap-2">
      {isOpen && (
        <ul className="max-h-64 w-80 overflow-auto rounded-md bg-neutral-100 py-1 text-sm shadow-lg ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/5">
          {schemaErrors.map((error, index) => {
            const line = Number(error.row);
            const isRevealable = Number.isInteger(line) && line >= 1;

            return (
              <li key={`${error.row}-${String(index)}`}>
                <button
                  type="button"
                  className="flex w-full items-baseline gap-2 px-3 py-1 text-left hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-neutral-800"
                  disabled={!isRevealable}
                  onClick={() => {
                    dispatch(requestReveal(line));
                  }}
                  title={error.reason}
                >
                  <span className="shrink-0 font-mono text-xs text-gray-500 dark:text-gray-400">L{error.row}</span>
                  <span className="truncate text-gray-700 dark:text-gray-300">{error.reason}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="flex items-center gap-2 rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white shadow-lg hover:bg-red-700"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        <WarningIcon />
        {String(schemaErrors.length)} problem{schemaErrors.length === 1 ? '' : 's'}
      </button>
    </div>
  );
}
