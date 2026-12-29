import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { GraphEdge } from '../primitives/GraphEdge';
import { GraphNode, type GraphNodeState } from '../primitives/GraphNode';
import type { PreviewComponentProps } from './BinarySearchPreview';

const NODES = {
  1: { x: 160, y: 21 },
  2: { x: 108, y: 55 },
  3: { x: 212, y: 55 },
  4: { x: 76, y: 92 },
  5: { x: 140, y: 92 },
  6: { x: 180, y: 92 },
  7: { x: 244, y: 92 },
} as const;

type TreeNodeId = keyof typeof NODES;

const EDGES: Array<[TreeNodeId, TreeNodeId]> = [
  [1, 2],
  [1, 3],
  [2, 4],
  [2, 5],
  [3, 6],
  [3, 7],
];

const LEVEL_ORDER: TreeNodeId[] = [1, 2, 3, 4, 5, 6, 7];
const STEP_DURATIONS_MS = [360, 380, 400, 460, 360, 360, 360, 740];

/**
 * Balanced binary tree BFS preview visiting nodes in level order 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7.
 */
export const TreeBFSPreview: React.FC<PreviewComponentProps> = ({
  isActive,
  reducedMotion,
  inView = true,
}) => {
  const { step } = usePreviewAnimation({
    isActive,
    reducedMotion,
    inView,
    stepDurationsMs: STEP_DURATIONS_MS,
  });

  const getNodeState = (id: TreeNodeId): GraphNodeState => {
    if (step === 0) {
      return id <= 3 ? 'discovered' : 'unvisited';
    }
    if (step >= 8) {
      return 'processed';
    }

    const processingIdx = step - 1; // 0 -> node 1 ... 6 -> node 7
    const nodeIdx = LEVEL_ORDER.indexOf(id);

    if (nodeIdx === processingIdx) return 'processing';
    if (nodeIdx < processingIdx) return 'processed';

    if (id === 2 || id === 3) return step >= 2 ? 'discovered' : 'unvisited';
    if (id === 4 || id === 5) return step >= 3 ? 'discovered' : 'unvisited';
    if (id === 6 || id === 7) return step >= 4 ? 'discovered' : 'unvisited';
    return 'unvisited';
  };

  const getEdgeState = (from: TreeNodeId, to: TreeNodeId) => {
    if (step === 0) {
      return { active: false, visited: false };
    }
    if (from === 1 && (to === 2 || to === 3)) {
      return { active: step === 2, visited: step > 2 };
    }
    if (from === 2 && (to === 4 || to === 5)) {
      return { active: step === 3, visited: step > 3 };
    }
    if (from === 3 && (to === 6 || to === 7)) {
      return { active: step === 4, visited: step > 4 };
    }
    return { active: false, visited: false };
  };

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Tree Level-Order BFS visualization preview"
    >
      {EDGES.map(([from, to]) => {
        const edgeState = getEdgeState(from, to);
        return (
          <GraphEdge
            key={`${from}-${to}`}
            x1={NODES[from].x}
            y1={NODES[from].y}
            x2={NODES[to].x}
            y2={NODES[to].y}
            active={edgeState.active}
            visited={edgeState.visited}
          />
        );
      })}

      {LEVEL_ORDER.map((id) => (
        <GraphNode
          key={id}
          cx={NODES[id].x}
          cy={NODES[id].y}
          r={13}
          label={id}
          state={getNodeState(id)}
        />
      ))}
    </svg>
  );
};
