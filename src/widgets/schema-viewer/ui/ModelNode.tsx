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
  // Table-level attributes worth surfacing: multi-schema, composite @@id and
  // @@unique([...]) — plain @@map already shows in the header next to the name.
  const modelFacts: Array<string> = [];
  if (data.schemaName) {
    modelFacts.push(`@schema(${data.schemaName})`);
  }
  if (data.primaryKey && data.primaryKey.fields.length > 1) {
    modelFacts.push(`@@id(${data.primaryKey.fields.join(', ')})`);
  }
  for (const uniqueIndex of data.uniqueIndexes ?? []) {
    modelFacts.push(`@@unique([${uniqueIndex.fields.join(', ')}])`);
  }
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
    <div className={cc([styles.card, 'node-card', highlightClass])} style={{ minWidth: 200, maxWidth: 500 }}>
      <table className="w-full font-sans text-gray-800 dark:text-gray-200" style={{ borderSpacing: 0 }}>
        <thead title={documentation} className={cc([styles.head, 'drag-handle__custom'])}>
          <tr>
            <th className={cc([styles.headMetrics, styles.headModel])} colSpan={4}>
              {data.name}
              {!!data.dbName && <span className="font-mono font-normal">&nbsp;({data.dbName})</span>}
            </th>
          </tr>
        </thead>
        {documentation && (
          <tbody>
            <tr>
              <td colSpan={4} className={cc([styles.docBand, 'nodrag cursor-auto'])}>
                {/* line-clamp must sit on a block child, not the table-cell: on a
                  td it leaks a half-clipped overflow line instead of hiding it. */}
                <div className="line-clamp-2 whitespace-pre-line">{documentation}</div>
              </td>
            </tr>
          </tbody>
        )}
        {modelFacts.length > 0 && (
          <tbody>
            <tr>
              <td colSpan={4} className={cc([styles.modelFacts, 'nodrag cursor-auto'])}>
                {modelFacts.join(' · ')}
              </td>
            </tr>
          </tbody>
        )}
        <tbody className="nodrag cursor-auto">{tableRows}</tbody>
      </table>
    </div>
  );
}
