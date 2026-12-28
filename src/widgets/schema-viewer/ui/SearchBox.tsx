import { useState } from 'react';
import chevronDown from '@iconify/icons-gg/chevron-down';
import chevronUp from '@iconify/icons-gg/chevron-up';
import closeIcon from '@iconify/icons-gg/close-o';
import { Icon } from '@iconify/react';
import cc from 'classcat';

interface ISearchBoxProps {
  query: string;
  onQueryChange: (query: string) => void;
  matchCount: number;
  activeIndex: number;
  onPrev: () => void;
  onNext: () => void;
}

// The `gg` icon pack ships no magnifier glyph, so it is inline (no new dep).
const SearchIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.45 4.38l3.06 3.06a.75.75 0 1 1-1.06 1.06l-3.06-3.06A7 7 0 0 1 2 9Z"
      clipRule="evenodd"
    />
  </svg>
);

/**
 * Diagram search: a magnifier toggle at the canvas top-right corner; opening
 * it expands the field to the left of the icon. Enter / Shift+Enter step
 * through the matches (centering the canvas on each); Escape clears the query
 * first, then closes. The highlight rings live on the node components via the
 * search context.
 */
export default function SearchBox({ query, onQueryChange, matchCount, activeIndex, onPrev, onNext }: ISearchBoxProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div
      className={cc([
        'absolute z-20 top-[15px] flex items-center gap-1',
        // Magnifier toggle pinned to the canvas top-right corner — on the same
        // horizontal line as the editor-toggle Controls («); the field expands
        // to its left. Below xl that Controls cluster moves to the top-right,
        // so there the search sits just to its left instead of on top of it.
        'xl:right-2.5',
        'max-xl:right-14',
      ])}
    >
      {isOpen && (
        <div className="flex items-center gap-1 rounded-md bg-neutral-100/95 px-2 py-1 shadow ring-1 ring-black/5 dark:bg-neutral-900/95 dark:ring-white/5">
          <input
            value={query}
            onChange={(event) => {
              onQueryChange(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                if (event.shiftKey) {
                  onPrev();
                } else {
                  onNext();
                }
              }

              if (event.key === 'Escape') {
                if (query !== '') {
                  onQueryChange('');
                } else {
                  setIsOpen(false);
                }
              }
            }}
            placeholder="Search models / fields"
            aria-label="Search diagram"
            className="w-36 bg-transparent px-1 py-0.5 text-sm text-gray-700 outline-none placeholder:text-gray-400 dark:text-gray-200 dark:placeholder:text-gray-500 sm:w-48"
          />
          {query !== '' && (
            <>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {matchCount === 0 ? '0/0' : `${String(activeIndex + 1)}/${String(matchCount)}`}
              </span>
              <button
                type="button"
                title="Previous match"
                disabled={matchCount === 0}
                onClick={onPrev}
                className="rounded p-0.5 hover:bg-neutral-200 disabled:opacity-40 dark:hover:bg-neutral-700"
              >
                <Icon icon={chevronUp} width={14} height={14} />
              </button>
              <button
                type="button"
                title="Next match"
                disabled={matchCount === 0}
                onClick={onNext}
                className="rounded p-0.5 hover:bg-neutral-200 disabled:opacity-40 dark:hover:bg-neutral-700"
              >
                <Icon icon={chevronDown} width={14} height={14} />
              </button>
              <button
                type="button"
                title="Clear search"
                onClick={() => {
                  onQueryChange('');
                }}
                className="rounded p-0.5 hover:bg-neutral-200 dark:hover:bg-neutral-700"
              >
                <Icon icon={closeIcon} width={12} height={12} />
              </button>
            </>
          )}
        </div>
      )}
      <button
        type="button"
        title={isOpen ? 'Close search' : 'Open search'}
        aria-expanded={isOpen}
        className={cc([
          // Mirrors the React Flow ControlButton chrome (26×26, square, white
          // with a soft shadow) so the toggle reads as a sibling of the «.
          'flex h-[26px] w-[26px] items-center justify-center text-gray-600 shadow-[0_0_2px_1px_rgba(0,0,0,0.08)] dark:text-gray-300',
          isOpen
            ? 'bg-neutral-200 dark:bg-neutral-700'
            : 'bg-white hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-700',
        ])}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        <SearchIcon />
      </button>
    </div>
  );
}
