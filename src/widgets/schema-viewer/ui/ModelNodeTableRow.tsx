import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Handle, Position, useReactFlow, useReactFlowStoreApi } from '@xyflow/react';
import cc from 'classcat';
import { createPortal } from 'react-dom';

import FieldPopover from './FieldPopover';
import {
  generateEnumEdgeTargetHandleId,
  generateRelationEdgeSourceHandleId,
  generateRelationEdgeTargetHandleId,
} from '@/shared/lib/prismaToFlow';
import type { IModelNodeData, IModelNodeDataColumn } from '@/shared/lib/types';

import styles from './Node.module.scss';

const isRelationed = ({ relationData }: IModelNodeDataColumn) => !!relationData?.side;

interface IModelNodeTableRowProps {
  data: IModelNodeData;
  sourceTableColumn: IModelNodeDataColumn;
}

export function ModelNodeTableRow({ data, sourceTableColumn }: IModelNodeTableRowProps) {
  const reactFlowStore = useReactFlowStoreApi();
  const { setCenter, getZoom } = useReactFlow();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [popPos, setPopPos] = useState<{ left: number; top: number } | null>(null);
  const rowRef = useRef<HTMLTableRowElement>(null);
  // The portaled popover sits outside the canvas transform, so it scales with
  // the viewport zoom by hand — its size stays tied to the model card's.
  const [zoom, setZoom] = useState(1);
  // Portal target = the viewer section (clipped by its overflow-hidden);
  // resolved once after mount because refs are off-limits during render.
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setPortalTarget(rowRef.current?.closest('section') ?? null);
  }, []);

  // Viewport rect of the row, expressed relative to the viewer section (the
  // popover portals into it and is clipped by its overflow) — glued to the
  // row, re-read on every canvas change, never clamped or moved.
  const updatePopPos = useCallback(() => {
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect) return;
    const bounds = rowRef.current?.closest('section')?.getBoundingClientRect();
    const originLeft = bounds ? bounds.left : 0;
    const originTop = bounds ? bounds.top : 0;
    setPopPos({
      left: rect.left - originLeft,
      top: rect.bottom + 4 - originTop,
    });
  }, []);

  const focusNode = async (nodeId: string) => {
    const { nodes } = reactFlowStore.nodesStore.getState();
    const node = nodes.find((iterNode) => iterNode.id === nodeId);

    if (!node) return;

    // Measured dimensions only exist once React Flow has measured the node;
    // fall back to the stored size and finally to defaults so pre-measurement
    // centers never compute NaN (the old `node.width!` trap).
    const x = node.position.x + (node.measured?.width ?? node.width ?? 240) / 2;
    const y = node.position.y + (node.measured?.height ?? node.height ?? 120) / 2;
    const zoom = getZoom();

    await setCenter(x, y, { zoom, duration: 1000 });
  };

  // The popover closes on Escape or on a press outside the row.
  useEffect(() => {
    if (!isPopoverOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPopoverOpen(false);
      }
    };
    const handlePointerDown = (event: Event) => {
      const target = event.target;
      // Clicks inside the portaled popover are not "outside" it.
      if (target instanceof Element && target.closest('.node-popover')) {
        return;
      }
      if (rowRef.current && target instanceof Node && !rowRef.current.contains(target)) {
        setIsPopoverOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    // Capture phase: React Flow's pane/node handlers can stop propagation or
    // suppress compatibility mouse events, so a bubbling document listener
    // would miss canvas clicks; pointerdown covers both event paths.
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('mousedown', handlePointerDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('mousedown', handlePointerDown, true);
    };
  }, [isPopoverOpen]);

  // The portaled popover stays glued to its row while the canvas pans/zooms:
  // React Flow moves the viewport via transform, so watch that node and read
  // the scale back from it for the popover's zoom-tied sizing.
  useEffect(() => {
    if (!isPopoverOpen) {
      return;
    }
    const sync = () => {
      updatePopPos();
      const viewportEl = document.querySelector('.react-flow__viewport');
      const matrix = viewportEl ? new DOMMatrixReadOnly(getComputedStyle(viewportEl).transform) : null;
      if (matrix && matrix.a !== 0) {
        setZoom(matrix.a);
      }
    };
    sync();
    const viewport = document.querySelector('.react-flow__viewport');
    const observer = new MutationObserver(sync);
    if (viewport) {
      observer.observe(viewport, { attributes: true, attributeFilter: ['style'] });
    }
    window.addEventListener('resize', updatePopPos);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePopPos);
    };
  }, [isPopoverOpen, updatePopPos]);

  const isRelations = isRelationed(sourceTableColumn);
  let targetHandle: ReactNode | null = null;
  let sourceHandle: ReactNode | null = null;

  if (sourceTableColumn.kind === 'enum') {
    const handleId = generateEnumEdgeTargetHandleId(data.name, sourceTableColumn.name);
    targetHandle = (
      <Handle
        key={handleId}
        className={cc([styles.handle, styles.left])}
        type="target"
        id={handleId}
        position={Position.Left}
        isConnectable={false}
      />
    );
  } else if (sourceTableColumn.relationData) {
    const targetHandleId = generateRelationEdgeTargetHandleId(
      data.name,
      sourceTableColumn.relationData.name,
      sourceTableColumn.name
    );
    const sourceHandleId = generateRelationEdgeSourceHandleId(
      data.name,
      sourceTableColumn.relationData.name,
      sourceTableColumn.name
    );

    targetHandle =
      sourceTableColumn.relationData.side === 'target' ? (
        <Handle
          key={targetHandleId}
          className={cc([styles.handle, styles.left])}
          type="target"
          id={targetHandleId}
          position={Position.Left}
          isConnectable={false}
        />
      ) : null;
    sourceHandle =
      sourceTableColumn.relationData.side === 'source' ? (
        <Handle
          key={sourceHandleId}
          className={cc([styles.handle, styles.right])}
          type="source"
          id={sourceHandleId}
          position={Position.Right}
          isConnectable={false}
        />
      ) : null;
  }

  const isEnum = sourceTableColumn.kind === 'enum';
  const isString = sourceTableColumn.displayType.toLocaleLowerCase() === 'string';
  const isContainsKeywords = sourceTableColumn.defaultValue?.match(/\(.*\)/);

  return (
    <tr
      key={sourceTableColumn.name}
      ref={rowRef}
      className={cc([
        styles.fieldsTableRow,
        'cursor-pointer hover:bg-gray-50 dark:hover:bg-neutral-700/40',
        { 'bg-sky-50 dark:bg-sky-500/10': isPopoverOpen },
      ])}
      onClick={() => {
        // The next single click on a field dismisses an open popover;
        // opening stays double-click-only.
        setIsPopoverOpen((open) => (open ? false : open));
      }}
      onDoubleClick={() => {
        // Open only on double click; dismissal: single click, Esc, outside.
        setIsPopoverOpen(true);
      }}
    >
      <td
        className={cc([
          styles.rowCell,
          'relative font-mono font-semibold text-xs',
          'text-[#0e107e] dark:text-[#76a2c0]',
        ])}
      >
        <button
          type="button"
          className="relative w-full text-left cursor-pointer"
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setIsPopoverOpen(true);
            }
          }}
        >
          {sourceTableColumn.name}
          {targetHandle}
        </button>
        {isPopoverOpen &&
          popPos &&
          createPortal(
            <FieldPopover column={sourceTableColumn} position={popPos} zoom={zoom} onFocusRelation={focusNode} />,
            portalTarget ?? document.body
          )}
      </td>
      <td
        className={cc([
          styles.rowCell,
          'font-mono text-right text-[11px]',
          { 'text-[#2e7f98] dark:text-[#46b59a]': !isRelations && !isEnum },
          { 'text-[#2702fc] dark:text-[#5385ae]': isRelations || isEnum },
        ])}
      >
        {sourceTableColumn.displayType}
      </td>
      <td className={cc([styles.rowCell, 'font-mono text-right text-[11px]'])}>
        <div className="relative">
          <p
            className={cc([
              { 'text-[#64a897] dark:text-[#bfc7c1]': !isEnum && !isContainsKeywords && !isString },
              { 'text-[#148659] dark:text-[#926b5b]': isString },
              { 'text-[#3b3b3b] dark:text-[#b7c3c2]': isEnum },
              { 'text-[#785e29] dark:text-[#c2c39c]': isContainsKeywords },
            ])}
          >
            {sourceTableColumn.defaultValue ?? ''}
          </p>
          {sourceHandle}
        </div>
      </td>
    </tr>
  );
}
