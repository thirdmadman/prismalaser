import { describe, expect, it } from 'vitest';

import { insertPositionCommentsToSchemaString } from './insertPositionCommentsToSchemaString';
import type { TCustomNode } from '@/shared/lib/types';

const mkNode = (id: string, x: number, y: number) => ({ id, position: { x, y } }) as unknown as TCustomNode;

const TWO_MODELS = [
  'datasource db {',
  '  provider = "postgresql"',
  '}',
  '',
  'model User {',
  '  id Int @id',
  '}',
  '',
  'model Post {',
  '  id Int @id',
  '}',
].join('\n');

describe('insertPositionCommentsToSchemaString', () => {
  it('inserts a comment above each model that lacks one', () => {
    const result = insertPositionCommentsToSchemaString(TWO_MODELS, [mkNode('User', 10, 20), mkNode('Post', 30, 40)]);
    expect(result).toContain('/// @Prismalaser.position(x:10, y:20)\nmodel User {');
    expect(result).toContain('/// @Prismalaser.position(x:30, y:40)\nmodel Post {');
  });

  it('does not duplicate comments for nodes that already have one', () => {
    const once = insertPositionCommentsToSchemaString(TWO_MODELS, [mkNode('User', 10, 20)]);
    if (once === null) {
      throw new Error('expected a position comment to be inserted');
    }
    const twice = insertPositionCommentsToSchemaString(once, [mkNode('User', 10, 20)]);
    expect(twice).toBe(once);
  });

  it('handles enum nodes', () => {
    const schema = ['model User {', '  id Int @id', '}', '', 'enum Role {', '  USER', '}'].join('\n');
    const result = insertPositionCommentsToSchemaString(schema, [mkNode('Role', 5, 5)]);
    expect(result).toContain('/// @Prismalaser.position(x:5, y:5)\nenum Role {');
  });

  it('returns null for empty or trivially short schemas', () => {
    expect(insertPositionCommentsToSchemaString('', [mkNode('User', 0, 0)])).toBeNull();
    expect(insertPositionCommentsToSchemaString('a', [mkNode('User', 0, 0)])).toBeNull();
  });
});
