import { describe, expect, it } from 'vitest';

import { generateFlowFromDMMF } from './prismaToFlow';
import type { IModelNodeData, IRelationEdgeData } from './types';
import type { DMMF } from '@prisma/generator-helper';

const scalarField = (name: string, type: string): DMMF.Field => ({
  kind: 'scalar',
  name,
  type,
  isRequired: true,
  isList: false,
  isUnique: false,
  isId: false,
  isReadOnly: false,
  hasDefaultValue: false,
});

const listField = (name: string, type: string, relationName: string): DMMF.Field => ({
  kind: 'object',
  name,
  type,
  relationName,
  isRequired: true,
  isList: true,
  isUnique: false,
  isId: false,
  isReadOnly: false,
  hasDefaultValue: false,
});

const model = (name: string, fields: Array<DMMF.Field>): DMMF.Model => ({
  name,
  dbName: null,
  schema: null,
  fields,
  uniqueFields: [],
  uniqueIndexes: [],
  primaryKey: null,
});

// Two models with an implicit many-to-many relation (list fields on both
// sides, no FK fields) — the case the join-table nodes used to carry.
const datamodel = {
  enums: [],
  models: [
    model('Product', [scalarField('id', 'Int'), listField('categories', 'Category', 'ProductToCategory')]),
    model('Category', [scalarField('id', 'Int'), listField('products', 'Product', 'ProductToCategory')]),
  ],
} as unknown as DMMF.Datamodel;

const mnEdge = (edges: ReturnType<typeof generateFlowFromDMMF>['edges']) =>
  edges.find((e) => (e.data as IRelationEdgeData | undefined)?.relationType === 'm-n');

describe('generateFlowFromDMMF — implicit many-to-many', () => {
  const { nodes, edges } = generateFlowFromDMMF(datamodel, [], null);

  it('draws a direct edge between the participants', () => {
    const edge = mnEdge(edges);
    expect(edge).toBeDefined();
    expect(edge?.source).toBe('Product');
    expect(edge?.target).toBe('Category');
  });

  it('gives the edge resolvable source/target handles', () => {
    const edge = mnEdge(edges);
    expect(edge?.sourceHandle).toBe('Product-ProductToCategory-Product-categories');
    expect(edge?.targetHandle).toBe('Category-ProductToCategory-Category-products');
  });

  it('exposes a source handle on the first participant and a target handle on the second', () => {
    // ModelNodeTableRow renders the source-type handle only when the column's
    // relationData.side is 'source' (target-type for 'target') — the edge's
    // handle ids must match those sides or React Flow renders no path.
    const product = nodes.find((n) => n.id === 'Product')?.data as IModelNodeData | undefined;
    const category = nodes.find((n) => n.id === 'Category')?.data as IModelNodeData | undefined;
    expect(product?.columns.find((c) => c.name === 'categories')?.relationData?.side).toBe('source');
    expect(category?.columns.find((c) => c.name === 'products')?.relationData?.side).toBe('target');
  });
});
