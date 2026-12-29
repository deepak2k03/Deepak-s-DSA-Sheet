import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { GraphEdge } from '../primitives/GraphEdge';
import { GraphNode, type GraphNodeState } from '../primitives/GraphNode';
import type { PreviewComponentProps } from './BinarySearchPreview';

const NODES = {
  A: { x: 160, y: 21 },
  B: { x: 112, y: 55 },
  C: { x: 208, y: 55 },
  D: { x: 78, y: 92 },
  E: { x: 144, y: 92 },
  F: { x: 242, y: 92 },
} as const;

type NodeId = keyof typeof NODES;

const EDGES: Array<[NodeId, NodeId]> = [
  ['A', 'B'],
  ['A', 'C'],
  ['B', 'D'],
  ['B', 'E'],
  ['C', 'F'],
];

// BFS queue order: A -> B -> C -> D -> E -> F
const QUEUE_ORDER: NodeId[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const STEP_DURATIONS_MS = [380, 420, 440, 480, 380, 380, 760];

/**
 * Graph BFS traversal preview starting from A in queue order A -> B -> C -> D -> E -> F.
 */
export const GraphBFSPreview: React.FC<PreviewComponentProps> = ({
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

  const getNodeState = (id: NodeId): GraphNodeState => {
    if (step === 0) {
      return id === 'A' || id === 'B' || id === 'C' ? 'discovered' : 'unvisited';
    }
    if (step >= 7) {
      return 'processed';
    }

    const processingIdx = step - 1; // 0=A, 1=B, 2=C, 3=D, 4=E, 5=F
    const nodeIdx = QUEUE_ORDER.indexOf(id);

    if (nodeIdx === processingIdx) return 'processing';
    if (nodeIdx < processingIdx) return 'processed';

    // Discovery timing per adjacency: A discovers B,C; B discovers D,E; C discovers F
    if (id === 'B' || id === 'C') return step >= 2 ? 'discovered' : 'unvisited';
    if (id === 'D' || id === 'E') return step >= 3 ? 'discovered' : 'unvisited';
    if (id === 'F') return step >= 4 ? 'discovered' : 'unvisited';
    return 'unvisited';
  };

  const getEdgeState = (from: NodeId, to: NodeId) => {
    if (step === 0) {
      return { active: false, visited: false };
    }
    if (from === 'A' && (to === 'B' || to === 'C')) {
      return { active: step === 2, visited: step > 2 };
    }
    if (from === 'B' && (to === 'D' || to === 'E')) {
      return { active: step === 3, visited: step > 3 };
    }
    if (from === 'C' && to === 'F') {
      return { active: step === 4, visited: step > 4 };
    }
    return { active: false, visited: false };
  };

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Graph Breadth-First Search visualization preview"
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

      {QUEUE_ORDER.map((id) => (
        <GraphNode
          key={id}
          cx={NODES[id].x}
          cy={NODES[id].y}
          label={id}
          state={getNodeState(id)}
        />
      ))}
    </svg>
  );
};
