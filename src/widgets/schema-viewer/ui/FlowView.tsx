import { useEffect, useMemo, useRef, useState } from 'react';
import doubleChevronLeft from '@iconify/icons-gg/chevron-double-left';
import doubleChevronRight from '@iconify/icons-gg/chevron-double-right';
import listTree from '@iconify/icons-gg/list-tree';
import { Icon } from '@iconify/react';
import {
  Background,
  BackgroundVariant,
  ControlButton,
  Controls,
  MiniMap,
  type Node,
  type NodeChange,
  type NodeChangeset,
  ReactFlow,
  type Viewport,
  useNodesInitialized,
  useOnViewportChange,
  useReactFlow,
} from '@xyflow/react';
import cc from 'classcat';
import { useDebounce } from 'react-use';

import DownloadButton from './DownloadButton';
import EnumNode from './EnumNode';
import Markers from './Markers';
import ModelNode from './ModelNode';
import RelationEdge from './RelationEdge';
import SearchBox from './SearchBox';
import { filterMatchingNodeIds } from '../lib/searchMatches';
import { updateSchemaStringByChanges } from '../lib/updateSchemaStringByChanges';
import type { DMMF } from '@prisma/generator-helper';
import { selectIsMiniMapVisible } from '@/app/features/configs/configsSlice';
import {
  selectDmmf,
  selectIsEditorOpened,
  selectText,
  setIsEditorOpened,
  setText,
} from '@/app/features/editor/editorSlice';
import {
  rearrangeNodes,
  selectEdges,
  selectIsSetFitViewNeeded,
  selectNodes,
  selectSearchActiveIndex,
  selectSearchQuery,
  setIsFirstSchemaRender,
  setIsSetFitViewNeeded,
  setNodes,
  setSearchActiveId,
  setSearchActiveIndex,
  setSearchQuery,
  setViewport,
} from '@/app/features/flowView/flowViewSlice';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { VIEWPORT_STORAGE_KEY } from '@/shared/config';
import { getElkLayout } from '@/shared/lib/layout';
import type { TCustomEdge, TCustomNode, TCustomNodeData } from '@/shared/lib/types';
import { useMediaQuery } from '@/shared/lib/useMediaQuery';

import styles from './FlowView.module.css';

const nodeTypes = {
  model: ModelNode,
  enum: EnumNode,
};

const edgeTypes = {
  relation: RelationEdge,
};

interface ISavedViewport {
  x: number;
  y: number;
  zoom: number;
  names: Array<string>;
}

export function FlowView() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector(selectNodes);
  const edges = useAppSelector(selectEdges);
  const schemaText = useAppSelector(selectText);
  const dmmf = useAppSelector(selectDmmf);
  const isMiniMapVisible = useAppSelector(selectIsMiniMapVisible);
  const isSetFitViewNeeded = useAppSelector(selectIsSetFitViewNeeded);
  const { fitView, setViewport: setViewportCamera } = useReactFlow();
  const isEditorOpened = useAppSelector(selectIsEditorOpened);
  const nodesInitialized = useNodesInitialized();
  const [viewChanges, setViewChanges] = useState<{ changes: Array<NodeChange>; isStopped: boolean }>({
    changes: [],
    isStopped: true,
  });
  const [viewportState, setViewportState] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  // Share links (?data=) always fit to view: a saved camera belongs to a different schema.
  const [shareLink] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('data')
  );
  const [savedViewport] = useState<ISavedViewport | null>(() => {
    if (typeof window === 'undefined') {
      return null;
    }
    const raw = window.localStorage.getItem(VIEWPORT_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const candidate = parsed as Partial<ISavedViewport>;
    if (
      typeof candidate.x !== 'number' ||
      typeof candidate.y !== 'number' ||
      typeof candidate.zoom !== 'number' ||
      !Array.isArray(candidate.names)
    ) {
      return null;
    }
    return candidate as ISavedViewport;
  });
  const namesRef = useRef<Array<string>>([]);

  useEffect(() => {
    namesRef.current = dmmf ? [...dmmf.models.map((m) => m.name), ...dmmf.enums.map((e) => e.name)] : [];
  }, [dmmf]);

  useDebounce(
    () => {
      dispatch(setViewport(viewportState));
      try {
        const payload: ISavedViewport = {
          x: viewportState.x,
          y: viewportState.y,
          zoom: viewportState.zoom,
          names: namesRef.current,
        };
        window.localStorage.setItem(VIEWPORT_STORAGE_KEY, JSON.stringify(payload));
      } catch (error) {
        console.error(error);
      }
    },
    10000,
    [viewportState]
  );

  useEffect(() => {
    dispatch(setIsFirstSchemaRender(false));
    dispatch(setIsSetFitViewNeeded(true));
  }, [dispatch]);

  useEffect(() => {
    if (!nodesInitialized || !isSetFitViewNeeded) {
      return;
    }

    const currentNames = dmmf ? [...dmmf.models.map((m) => m.name), ...dmmf.enums.map((e) => e.name)] : null;
    const canRestore =
      savedViewport !== null &&
      !shareLink &&
      currentNames !== null &&
      savedViewport.names.every((name) => currentNames.includes(name));

    if (canRestore) {
      setViewportCamera({ x: savedViewport.x, y: savedViewport.y, zoom: savedViewport.zoom }, { duration: 0 }).catch(
        (e: unknown) => {
          console.error(e);
        }
      );
      dispatch(setIsSetFitViewNeeded(false));
      return;
    }

    fitView()
      .then(() => dispatch(setIsSetFitViewNeeded(false)))
      .catch((e: unknown) => {
        console.error(e);
      });
  }, [dispatch, dmmf, fitView, isSetFitViewNeeded, nodesInitialized, savedViewport, shareLink, setViewportCamera]);

  useOnViewportChange({
    onChange: (viewport: Viewport) => {
      if (
        Math.floor(viewport.x / 10) === Math.floor(viewportState.x / 10) &&
        Math.floor(viewport.y / 10) === Math.floor(viewportState.y / 10) &&
        Math.floor(viewport.zoom / 10) === Math.floor(viewportState.zoom / 10)
      ) {
        return;
      }
      setViewportState(viewport);
    },
  });

  const isBiggerThanXl = useMediaQuery('(min-width: 80rem)');

  // Diagram search state lives in the flowView slice; the node components
  // derive their own highlight rings from selectSearchQuery/selectSearchActiveId.
  const searchQuery = useAppSelector(selectSearchQuery);
  const searchActiveIndex = useAppSelector(selectSearchActiveIndex);
  const searchMatches = useMemo(() => filterMatchingNodeIds(nodes, searchQuery), [nodes, searchQuery]);
  const safeSearchIndex = searchMatches.length === 0 ? 0 : Math.min(searchActiveIndex, searchMatches.length - 1);
  const activeSearchId = searchMatches[safeSearchIndex] ?? null;

  const handleSearchQueryChange = (query: string) => {
    dispatch(setSearchQuery(query));
  };

  const gotoPrevSearchMatch = () => {
    if (searchMatches.length > 0) {
      dispatch(setSearchActiveIndex((searchActiveIndex - 1 + searchMatches.length) % searchMatches.length));
    }
  };

  const gotoNextSearchMatch = () => {
    if (searchMatches.length > 0) {
      dispatch(setSearchActiveIndex((searchActiveIndex + 1) % searchMatches.length));
    }
  };

  // Publish the centered match so the node rings can pick it up (single
  // computation point; nodes stay O(1) per render).
  useEffect(() => {
    dispatch(setSearchActiveId(activeSearchId));
  }, [activeSearchId, dispatch]);

  // Center the canvas on the active match. fitView with a node filter uses the
  // store's measured dimensions (node.width is not reliably populated here).
  useEffect(() => {
    if (!activeSearchId) {
      return;
    }

    fitView({ nodes: [{ id: activeSearchId }], duration: 400, padding: 0.4, maxZoom: 1 }).catch((e: unknown) => {
      console.error(e);
    });
  }, [activeSearchId, fitView]);

  const disperseLayout = async (dmmf: DMMF.Datamodel | null, nodes: Array<TCustomNode>, edges: Array<TCustomEdge>) => {
    const layout = await getElkLayout(nodes, edges);

    dispatch(rearrangeNodes({ dmmf, layout }));
  };

  const onNodesChangeAction = (changes: NodeChangeset<TCustomNode>, nodes: Array<TCustomNode>, schemaText: string) => {
    // Deep clone nodes before passing to applyTo because Redux uses Immer
    // which creates read-only draft objects that cannot be mutated directly.
    const clonedNodes = JSON.parse(JSON.stringify(nodes)) as Array<Node<TCustomNodeData>>;
    const calculatedChanges = changes.applyTo(clonedNodes);
    dispatch(setNodes(calculatedChanges));
    const filteredChangesOnlyPosition = changes.toArray().filter((el) => el.type === 'position');
    if (filteredChangesOnlyPosition.length === 0) {
      return;
    }

    const isFinishedDragging = filteredChangesOnlyPosition.filter((el) => el.dragging === false);
    const accumulatedChanges = [...viewChanges.changes, ...filteredChangesOnlyPosition];

    if (isFinishedDragging.length === 0) {
      setViewChanges({
        changes: accumulatedChanges,
        isStopped: false,
      });

      return;
    }

    setViewChanges({
      changes: [],
      isStopped: true,
    });

    const newSchemaString = updateSchemaStringByChanges(schemaText, accumulatedChanges);
    dispatch(setText(newSchemaString));
  };

  return (
    <section
      className={cc([styles.flowViewSection, 'relative', 'overflow-hidden', 'dark:bg-neutral-900', 'xl:min-h-full'])}
    >
      <SearchBox
        query={searchQuery}
        onQueryChange={handleSearchQueryChange}
        matchCount={searchMatches.length}
        activeIndex={safeSearchIndex}
        onPrev={gotoPrevSearchMatch}
        onNext={gotoNextSearchMatch}
      />
      <Markers />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        edgeTypes={edgeTypes}
        nodeTypes={nodeTypes}
        minZoom={0.05}
        snapToGrid={true}
        snapGrid={[10, 10]}
        onNodesChange={(changes) => {
          onNodesChangeAction(changes, nodes, schemaText);
        }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={2} color="currentColor" className="text-gray-200" />
        <Controls
          position={isBiggerThanXl ? 'bottom-left' : 'bottom-right'}
          orientation={isBiggerThanXl ? 'vertical' : 'horizontal'}
        >
          <ControlButton title="Disperse nodes" onClick={() => disperseLayout(dmmf, nodes, edges)}>
            <Icon icon={listTree} />
          </ControlButton>
          <DownloadButton />
        </Controls>

        <Controls
          position={isBiggerThanXl ? 'top-left' : 'top-right'}
          showZoom={false}
          showFitView={false}
          showInteractive={false}
        >
          <ControlButton
            className={cc([styles.noShrinkIcon, 'rotate-270 xl:rotate-0'])}
            title={isEditorOpened ? 'Hide editor' : 'Show editor'}
            onClick={() => {
              dispatch(setIsEditorOpened(!isEditorOpened));
              if (!isEditorOpened && !isBiggerThanXl) {
                window.scrollTo({
                  top: 0,
                  behavior: 'smooth',
                });
              }
            }}
          >
            <Icon icon={isEditorOpened ? doubleChevronLeft : doubleChevronRight} height={24} width={24} />
          </ControlButton>
        </Controls>

        {isMiniMapVisible && <MiniMap pannable />}
      </ReactFlow>
    </section>
  );
}
