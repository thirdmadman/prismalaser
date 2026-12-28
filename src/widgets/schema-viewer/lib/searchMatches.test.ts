import { describe, expect, it } from 'vitest';

import { filterMatchingNodeIds, nodeDataMatchesQuery } from './searchMatches';
import type { TCustomNode } from '@/shared/lib/types';

const modelNode = {
  id: 'User',
  type: 'model',
  position: { x: 0, y: 0 },
  data: {
    type: 'model',
    name: 'User',
    columns: [{ name: 'email' }, { name: 'id' }],
  },
} as unknown as TCustomNode;

const enumNode = {
  id: 'Role',
  type: 'enum',
  position: { x: 0, y: 0 },
  data: { type: 'enum', name: 'Role', values: ['USER', 'ADMIN'] },
} as unknown as TCustomNode;

describe('nodeMatchesQuery', () => {
  it('matches node names case-insensitively', () => {
    expect(nodeDataMatchesQuery(modelNode.data, 'use')).toBe(true);
    expect(nodeDataMatchesQuery(modelNode.data, 'USER')).toBe(true);
    expect(nodeDataMatchesQuery(modelNode.data, 'post')).toBe(false);
  });

  it('matches model column names', () => {
    expect(nodeDataMatchesQuery(modelNode.data, 'mail')).toBe(true);
    expect(nodeDataMatchesQuery(modelNode.data, 'title')).toBe(false);
  });

  it('matches enum value names', () => {
    expect(nodeDataMatchesQuery(enumNode.data, 'adm')).toBe(true);
    expect(nodeDataMatchesQuery(enumNode.data, 'user')).toBe(true);
  });

  it('never matches on an empty or whitespace query', () => {
    expect(nodeDataMatchesQuery(modelNode.data, '')).toBe(false);
    expect(nodeDataMatchesQuery(modelNode.data, '   ')).toBe(false);
  });
});

describe('filterMatchingNodeIds', () => {
  it('returns matching ids in canvas order', () => {
    expect(filterMatchingNodeIds([modelNode, enumNode], 'r')).toEqual(['User', 'Role']);
    expect(filterMatchingNodeIds([modelNode, enumNode], 'zzz')).toEqual([]);
    expect(filterMatchingNodeIds([modelNode], '')).toEqual([]);
  });
});
