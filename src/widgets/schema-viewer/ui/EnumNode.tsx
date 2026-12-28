import { useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import cc from 'classcat';

import { nodeDataMatchesQuery } from '../lib/searchMatches';
import { selectSearchActiveId, selectSearchQuery } from '@/app/features/flowView/flowViewSlice';
import { useAppSelector } from '@/app/hooks';
import { stripSchemaMarkers } from '@/shared/lib/schemaDocumentation';
import type { IEnumNodeData } from '@/shared/lib/types';

import styles from './Node.module.scss';

const MAX_VALUES = 12;

interface IEnumNodeProps {
  data: IEnumNodeData;
}

export default function EnumNode({ data }: IEnumNodeProps) {
  const [expanded, setExpanded] = useState(false);
  const documentation = stripSchemaMarkers(data.documentation);
  const searchQuery = useAppSelector(selectSearchQuery);
  const searchActiveId = useAppSelector(selectSearchActiveId);
  const isHit = searchQuery !== '' && nodeDataMatchesQuery(data, searchQuery);
  const highlightClass =
    searchActiveId === data.name
      ? 'outline-2 outline-offset-2 outline-sky-500'
      : isHit
        ? 'outline-2 outline-offset-2 outline-sky-500/50'
        : '';

  return (
    <div>
      <table
        className={cc([
          'font-sans bg-white border-2 border-separate border-black dark:border-white rounded-lg bg-white dark:bg-neutral-800 text-gray-800 dark:text-gray-200',
          highlightClass,
        ])}
        style={{ minWidth: 200, maxWidth: 500, borderSpacing: 0 }}
      >
        <thead title={documentation} className={cc([styles.head, 'drag-handle__custom'])}>
          <tr>
            <th
              className="p-2 font-extrabold border-b-2 border-black dark:border-white bg-emerald-200 dark:bg-emerald-900 rounded-t-md"
              colSpan={1}
            >
              {data.name}
              {!!data.dbName && <span className="font-mono font-normal">&nbsp;({data.dbName})</span>}
            </th>
          </tr>
        </thead>
        {documentation && (
          <tbody>
            <tr>
              <td className="nodrag cursor-auto bg-gray-100 p-2 dark:bg-neutral-900/50">
                {/* line-clamp must sit on a block child, not the table-cell: on a
                    td it leaks a half-clipped overflow line instead of hiding it. */}
                <div className="line-clamp-2 whitespace-pre-line text-xs text-gray-500 dark:text-gray-400">
                  {documentation}
                </div>
              </td>
            </tr>
          </tbody>
        )}
        <tbody
          className={cc([
            'nodrag',
            'cursor-auto',
            'flex',
            'flex-col',
            'overflow-hidden',
            { 'max-h-[500px]': !expanded && data.values.length > MAX_VALUES },
          ])}
        >
          {data.values.map((val) => (
            <tr key={val} className={styles.fieldsTableRow}>
              <td className="flex p-2 font-mono border-t-2 border-gray-300">{val}</td>
            </tr>
          ))}
        </tbody>
        {data.values.length > MAX_VALUES && (
          <tbody className="nodrag cursor-auto">
            <tr>
              <td className="flex">
                <button
                  type="button"
                  className="w-full px-4 py-2 font-semibold bg-blue-200 dark:bg-blue-800 rounded cursor-pointer"
                  onClick={() => {
                    setExpanded(!expanded);
                  }}
                >
                  {expanded ? 'Fold' : 'Expand'}
                </button>
              </td>
            </tr>
          </tbody>
        )}
      </table>

      <Handle
        className={cc([styles.handle, styles.bottom])}
        type="source"
        position={Position.Bottom}
        id={data.name}
        isConnectable={false}
      />
    </div>
  );
}
