import type { TCustomNode, TCustomNodeData } from '@/shared/lib/types';

/** Case-insensitive diagram search: a node matches when its name — or any of
 * its column names (models) / value names (enums) — contains the query. */
export const nodeDataMatchesQuery = (data: TCustomNodeData, query: string): boolean => {
  const normalized = query.trim().toLowerCase();

  if (!normalized) {
    return false;
  }

  if (data.name.toLowerCase().includes(normalized)) {
    return true;
  }

  // `data` is a discriminated union on `type`; `in`-narrowing would not work
  // because both variants extend Record<string, unknown>.
  if (data.type === 'model') {
    return data.columns.some((column) => column.name.toLowerCase().includes(normalized));
  }

  return data.values.some((value) => value.toLowerCase().includes(normalized));
};

/** Ids of the matching nodes, in canvas order. */
export const filterMatchingNodeIds = (nodes: Array<TCustomNode>, query: string): Array<string> =>
  nodes.filter((node) => nodeDataMatchesQuery(node.data, query)).map((node) => node.id);
