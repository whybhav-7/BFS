export interface GraphVertexDef {
  id: string;
  label: string;
  role: string;
}

export interface GraphEdgeDef {
  from: string;
  to: string;
}

export interface GraphPreset {
  id: string;
  name: string;
  subtitle: string;
  defaultStartId: string;
  vertices: GraphVertexDef[];
  edges: GraphEdgeDef[];
}

export type VertexStatus = 'unvisited' | 'queued' | 'visiting' | 'visited';

export type EdgeStatus = 'unexplored' | 'checking' | 'tree' | 'cross';

export type BfsActionKind =
  | 'ready'
  | 'enqueue-start'
  | 'dequeue'
  | 'discover-edge'
  | 'skip-edge'
  | 'finish-vertex'
  | 'complete';

export interface BfsVertexSnapshot {
  status: VertexStatus;
  visitOrder: number | null;
  level: number | null;
  parentId: string | null;
}

export interface BfsEdgeSnapshot {
  key: string;
  from: string;
  to: string;
  status: EdgeStatus;
  directedFrom: string | null;
  directedTo: string | null;
}

export interface BfsStep {
  index: number;
  kind: BfsActionKind;
  title: string;
  detail: string;
  activeVertexId: string | null;
  activeEdgeKey: string | null;
  queue: string[];
  visitedOrder: string[];
  currentLevel: number;
  maxLevel: number;
  vertices: Record<string, BfsVertexSnapshot>;
  edges: Record<string, BfsEdgeSnapshot>;
  dequeuedVertexId: string | null;
  enqueuedVertexId: string | null;
  backtrackPath: string[] | null;
  backtrackEdgeKeys: string[];
}

export type BotanicalRole = 'base' | 'branch' | 'leaf';

export interface SpanningTreeNode {
  id: string;
  level: number;
  role: BotanicalRole;
  status: VertexStatus;
  visitOrder: number | null;
  parentId: string | null;
  children: SpanningTreeNode[];
}
