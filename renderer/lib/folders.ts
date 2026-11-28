import type { Folder } from "@/lib/api";

export interface FolderNode {
  name: string;
  path: string;
  count: number;
  children: FolderNode[];
}

const collator = new Intl.Collator(undefined, { numeric: true });
/** Each folder's tree, kept: it's asked for on every render. */
const trees = new WeakMap<Folder, FolderNode[]>();

/** The folders within a library folder, as a tree in name order. */
export function folderTree(folder: Folder): FolderNode[] {
  const kept = trees.get(folder);
  if (kept) return kept;
  const root: FolderNode = { name: "", path: "", count: 0, children: [] };
  const byPath = new Map<string, FolderNode>([["", root]]);
  // Paths arrive sorted, so every parent comes before its children.
  for (const dir of folder.dirs) {
    const cut = dir.path.lastIndexOf("/");
    const node: FolderNode = {
      name: dir.path.slice(cut + 1),
      path: dir.path,
      count: dir.count,
      children: [],
    };
    (byPath.get(cut < 0 ? "" : dir.path.slice(0, cut)) ?? root).children.push(node);
    byPath.set(dir.path, node);
  }
  const sort = (nodes: FolderNode[]) => {
    nodes.sort((a, b) => collator.compare(a.name, b.name));
    for (const n of nodes) sort(n.children);
  };
  sort(root.children);
  trees.set(folder, root.children);
  return root.children;
}
