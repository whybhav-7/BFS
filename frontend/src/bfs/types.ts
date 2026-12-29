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
  /** 1-based order in which the vertex was popped/visited, or null if not yet visited */
  visitOrder: number | null;
  /** Shortest distance (hop count / BFS level) from start vertex, or null if undiscovered */
  level: number | null;
  /** Parent vertex id in the BFS spanning tree, or null */
  parentId: string | null;
}

export interface BfsEdgeSnapshot {
  key: string;
  from: string;
  to: string;
  status: EdgeStatus;
  /** Direction of inspection/discovery (from -> to), if applicable */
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
  /** Exact path back through parent junctions to the next vertex in the queue once nutrients are received */
  backtrackPath: string[] | null;
  backtrackEdgeKeys: string[];
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GraphLayout {
  positions: Record<string, Vec3>;
  /** Exact BFS level (distance from start) for each vertex */
  levels: Record<string, number>;
  /** Parent vertex id in the BFS spanning tree */
  parents: Record<string, string | null>;
  /** Maximum BFS level present in the graph from this start vertex */
  maxLevel: number;
  /** Radius in world units for each depth ring (index = level) */
  levelRadii: number[];
  /** Outer board radius */
  boardRadius: number;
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

export type VisualMode = 'tree' | 'table';

export type LabelMode = 'all' | 'vertices' | 'off';

export type CameraPreset = 'hero' | 'top' | 'queue' | 'side';

