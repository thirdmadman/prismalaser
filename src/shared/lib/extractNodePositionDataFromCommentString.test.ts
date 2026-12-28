import { describe, expect, it } from 'vitest';

import { extractNodePositionDataFromCommentString } from './extractNodePositionDataFromCommentString';

describe('extractNodePositionDataFromCommentString', () => {
  it('parses a canonical position comment', () => {
    expect(extractNodePositionDataFromCommentString('/// @Prismalaser.position(x: 100, y: -100)')).toEqual({
      x: 100,
      y: -100,
    });
  });

  it('parses reversed order (y before x)', () => {
    expect(extractNodePositionDataFromCommentString('/// @Prismalaser.position(y: 5, x: 7)')).toEqual({
      x: 7,
      y: 5,
    });
  });

  it('stops at the end of the line, tolerating surrounding schema text', () => {
    const commentString = 'model User {\n}\n\n/// @Prismalaser.position(x: -1, y: 2)\n\nmodel Post {\n}\n';
    expect(extractNodePositionDataFromCommentString(commentString)).toEqual({ x: -1, y: 2 });
  });

  it('returns null when the signature is absent', () => {
    expect(extractNodePositionDataFromCommentString('model User {\n  id Int @id\n}\n')).toBeNull();
  });

  it('returns null for malformed payloads', () => {
    expect(extractNodePositionDataFromCommentString('/// @Prismalaser.position()')).toBeNull();
    expect(extractNodePositionDataFromCommentString('/// @Prismalaser.position(x: )')).toBeNull();
    expect(extractNodePositionDataFromCommentString('/// @Prismalaser.position(x: 1)')).toBeNull();
  });
});
