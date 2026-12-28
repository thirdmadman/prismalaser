import cc from 'classcat';

import { stripSchemaMarkers } from '@/shared/lib/schemaDocumentation';
import type { IModelNodeDataColumn } from '@/shared/lib/types';

const CHIP_CLASS =
  'rounded border border-gray-200 bg-gray-100 px-1.5 py-px font-mono text-[10px] text-gray-600 dark:border-neutral-600 dark:bg-neutral-600 dark:text-gray-200';

interface IFieldPopoverProps {
  column: IModelNodeDataColumn;
  onFocusRelation: (modelName: string) => void;
  position: { left: number; top: number };
  /** Viewport zoom — the popover scales with it so its size stays tied to the model card's. */
  zoom: number;
}

/**
 * Detail card for a field row: attributes, relation target and the field's
 * doc comment. Read-only — it never writes to the schema text; the relation
 * "Center" action replaces the old row-name click navigation.
 * Rendered via a portal into <body> so no canvas element can stack over it.
 */
export default function FieldPopover({ column, onFocusRelation, position, zoom }: IFieldPopoverProps) {
  const documentation = stripSchemaMarkers(column.documentation);
  const isRelation = !!column.relationData?.side;
  const isEnum = column.kind === 'enum';
  const relation = column.relationData;
  const summary = [
    column.isId ? 'Primary key' : null,
    column.isUnique ? 'unique' : null,
    column.isRequired ? 'not nullable' : 'nullable',
    column.isList ? 'list' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="node-popover absolute z-[100] w-[250px] rounded-lg border border-gray-200 bg-white p-3 pb-[7px] text-left shadow-lg dark:border-[#3a3a3a] dark:bg-[#2e2e2e]"
      style={{
        left: position.left,
        top: position.top,
        transform: `scale(${zoom.toFixed(3)})`,
        transformOrigin: 'top left',
      }}
    >
      {/* Caret pinning the popover to its field row, as in the design mock. */}
      <div
        className={cc([
          'pointer-events-none absolute -top-[5px] left-[18px] h-2 w-2 rotate-45 border-t border-l',
          'border-gray-200 bg-white dark:border-[#3a3a3a] dark:bg-[#2e2e2e]',
        ])}
      />
      <div className="mb-1.5 flex items-baseline gap-2">
        <span className="font-mono text-xs font-semibold text-[#0e107e] dark:text-[#76a2c0]">{column.name}</span>
        <span
          className={cc([
            'font-mono text-[11px]',
            isRelation || isEnum ? 'text-[#2702fc] dark:text-[#5385ae]' : 'text-[#2e7f98] dark:text-[#46b59a]',
          ])}
        >
          {column.displayType}
        </span>
      </div>
      <div className="mb-1.5 flex flex-wrap gap-1">
        {column.isId && <span className={CHIP_CLASS}>@id</span>}
        {column.isUnique && <span className={CHIP_CLASS}>@unique</span>}
        {column.isList && <span className={CHIP_CLASS}>[]</span>}
        {!column.isList && !column.isRequired && <span className={CHIP_CLASS}>optional</span>}
        {isEnum && <span className={CHIP_CLASS}>enum</span>}
        {relation && <span className={CHIP_CLASS}>{relation.type}</span>}
        {column.defaultValue && <span className={CHIP_CLASS}>@default({column.defaultValue})</span>}
        {column.isReadOnly && <span className={CHIP_CLASS}>read-only</span>}
        {column.isGenerated && <span className={CHIP_CLASS}>generated</span>}
        {column.isUpdatedAt && <span className={CHIP_CLASS}>@updatedAt</span>}
        {column.kind === 'unsupported' && <span className={CHIP_CLASS}>unsupported</span>}
        {column.nativeType && <span className={CHIP_CLASS}>@db.{column.nativeType}</span>}
        {column.dbName && column.dbName !== column.name && <span className={CHIP_CLASS}>@map({column.dbName})</span>}
        {relation?.onDelete && <span className={CHIP_CLASS}>on delete: {relation.onDelete}</span>}
        {relation?.onUpdate && <span className={CHIP_CLASS}>on update: {relation.onUpdate}</span>}
      </div>
      <div className="mb-1 text-[11px] tracking-tight text-gray-600 dark:text-gray-300">{summary}</div>
      {relation && (
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-gray-600 dark:text-gray-300">
          <span>
            → {column.type}
            {relation.fromFields?.length && relation.toFields?.length
              ? ` via ${relation.fromFields.join(', ')} → ${relation.toFields.join(', ')}`
              : ''}
          </span>
          <button
            type="button"
            className="rounded border border-gray-200 px-1.5 py-px text-[10px] cursor-pointer hover:bg-gray-100 dark:border-neutral-600 dark:hover:bg-neutral-600"
            onClick={() => {
              onFocusRelation(column.type);
            }}
          >
            Center
          </button>
        </div>
      )}
      {/* Horizontal rule always separates the attribute block from doc/hint,
          exactly like the design mock — even when the field has no doc. */}
      <div className="border-t border-gray-200 pt-1 dark:border-neutral-600">
        {documentation && <div className="text-[11px] italic text-gray-500 dark:text-gray-400">{documentation}</div>}
        <div className="mt-[5px] text-[10px] text-gray-400 dark:text-gray-500">
          <kbd className="rounded border border-gray-300 bg-gray-100 px-1 py-px font-mono text-[9px] text-gray-500 dark:border-neutral-500 dark:bg-neutral-600 dark:text-gray-300">
            Esc
          </kbd>{' '}
          or click outside to close
        </div>
      </div>
    </div>
  );
}
