import cc from 'classcat';

import { ModelNodeTableRow } from './ModelNodeTableRow';
import { nodeDataMatchesQuery } from '../lib/searchMatches';
import { selectSearchActiveId, selectSearchQuery } from '@/app/features/flowView/flowViewSlice';
import { useAppSelector } from '@/app/hooks';
import { stripSchemaMarkers } from '@/shared/lib/schemaDocumentation';
import type { IModelNodeData } from '@/shared/lib/types';

import styles from './Node.module.scss';
import './ReactFlowNode.css';

interface IModelNodeProps {
  data: IModelNodeData;
}

export default function ModelNode({ data }: IModelNodeProps) {
  const tableRows = data.columns.map((col) => <ModelNodeTableRow data={data} sourceTableColumn={col} key={col.name} />);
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
            className="p-2 font-extrabold bg-neutral-200 dark:bg-neutral-900 border-b-2 border-black dark:border-white rounded-t-md"
            colSpan={4}
          >
            {data.name}
            {!!data.dbName && <span className="font-mono font-normal">&nbsp;({data.dbName})</span>}
          </th>
        </tr>
      </thead>
      {documentation && (
        <tbody>
          <tr>
            <td colSpan={4} className="nodrag cursor-auto bg-gray-100 p-2 dark:bg-neutral-900/50">
              {/* line-clamp must sit on a block child, not the table-cell: on a
                  td it leaks a half-clipped overflow line instead of hiding it. */}
              <div className="line-clamp-2 whitespace-pre-line text-xs text-gray-500 dark:text-gray-400">
                {documentation}
              </div>
            </td>
          </tr>
        </tbody>
      )}
      <tbody className="nodrag cursor-auto">{tableRows}</tbody>
    </table>
  );
}
