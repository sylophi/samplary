import { ChevronRight, CircleArrowUp, Library, Plus, Star, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Updates } from "@/components/updates";
import {
  api,
  type Category,
  type Folder,
  type Overview,
  type Picks,
  type Place,
  type Progress,
} from "@/lib/api";
import { sameCategory, samePlace } from "@/lib/filters";
import { folderTree, type FolderNode } from "@/lib/folders";
import { formatCount } from "@/lib/format";

function Item({
  depth = 0,
  active,
  excluded,
  label,
  count,
  icon,
  open,
  onToggle,
  onClick,
  trailing,
}: {
  depth?: number;
  active: boolean;
  /** Filtered out of the results. */
  excluded?: boolean;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  open?: boolean;
  onToggle?: () => void;
  onClick: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <div
      onClick={onClick}
      className={`group flex h-7 items-center gap-1.5 rounded-md pr-2 text-[13px] ${
        active ? "bg-selected text-foreground" : "text-foreground/85 hover:bg-accent"
      }`}
      style={{ paddingLeft: 6 + depth * 14 }}
    >
      {onToggle ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="flex size-4 shrink-0 items-center justify-center text-muted-foreground"
        >
          <ChevronRight className={`size-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
        </button>
      ) : (
        <span className="w-4 shrink-0">{icon}</span>
      )}
      <span
        className={`min-w-0 flex-1 truncate ${excluded ? "text-muted-foreground line-through" : ""}`}
      >
        {label}
      </span>
      {trailing}
      {count !== undefined && (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatCount(count)}
        </span>
      )}
    </div>
  );
}

function Heading({ children, actions }: { children: string; actions?: React.ReactNode }) {
  return (
    <div className="mt-5 mb-1 flex h-6 items-center justify-between px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
      {children}
      {actions}
    </div>
  );
}

export function Sidebar({
  overview,
  favorites,
  folders,
  categories,
  onPlace,
  onCategory,
  onAddFolder,
  onRemoveFolder,
}: {
  overview: Overview | null;
  favorites: boolean;
  folders: Picks<Place>;
  categories: Picks<Category>;
  /** Only the favorites, only `place`, or with neither all samples. */
  onPlace: (favorites: boolean, place: Place | null) => void;
  /** Only `category`, or with none all of them. */
  onCategory: (category: Category | null) => void;
  onAddFolder: () => void;
  onRemoveFolder: (folder: Folder) => void;
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const all = !favorites && folders.include.length === 0;
  const state = <T,>(picks: Picks<T>, same: (a: T, b: T) => boolean, item: T) => ({
    active: picks.include.some((i) => same(i, item)),
    excluded: picks.exclude.some((i) => same(i, item)),
  });

  /** Whether it's the only category picked, which a click on it lets go. */
  const alone = (category: Category) =>
    categories.exclude.length === 0 &&
    categories.include.length === 1 &&
    sameCategory(categories.include[0], category);

  const renderNodes = (folder: Folder, nodes: FolderNode[], depth: number): React.ReactNode =>
    nodes.map((node) => {
      const key = `${folder.id}:${node.path}`;
      const place = { folder: folder.id, dir: node.path };
      return (
        <div key={key}>
          <Item
            depth={depth}
            {...state(folders, samePlace, place)}
            label={node.name}
            count={node.count}
            open={open.has(key)}
            onToggle={node.children.length ? () => toggle(key) : undefined}
            onClick={() => onPlace(false, place)}
          />
          {open.has(key) && renderNodes(folder, node.children, depth + 1)}
        </div>
      );
    });

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r bg-sidebar">
      <div data-drag-region className="flex h-13 shrink-0 items-center justify-end px-3">
        <Updates />
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <Item
          active={all}
          label="all samples"
          count={overview?.total}
          icon={<Library className="size-3.5 text-muted-foreground" />}
          onClick={() => onPlace(false, null)}
        />
        <Item
          active={favorites}
          label="favorites"
          count={overview?.favorites}
          icon={<Star className="size-3.5 text-muted-foreground" />}
          onClick={() => onPlace(true, null)}
        />

        <Heading
          actions={
            <button
              title="Add a folder"
              onClick={onAddFolder}
              className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Plus className="size-4" />
            </button>
          }
        >
          folders
        </Heading>
        {overview?.folders.map((folder) => {
          const key = `${folder.id}:`;
          const nodes = folderTree(folder);
          const place = { folder: folder.id, dir: null };
          return (
            <div key={folder.id}>
              <Item
                {...state(folders, samePlace, place)}
                label={folder.name}
                count={folder.count}
                open={open.has(key)}
                onToggle={nodes.length ? () => toggle(key) : undefined}
                onClick={() => onPlace(false, place)}
                trailing={
                  <button
                    title="Remove from library"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFolder(folder);
                    }}
                    className="hidden size-4 shrink-0 items-center justify-center text-muted-foreground group-hover:flex hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                }
              />
              {open.has(key) && renderNodes(folder, nodes, 1)}
            </div>
          );
        })}

        {!!overview?.categories.length && (
          <>
            <Heading>categories</Heading>
            {overview.categories.map((c) => {
              const key = `category:${c.name}`;
              const whole = { category: c.name, subcategory: null };
              return (
                <div key={c.name}>
                  <Item
                    {...state(categories, sameCategory, whole)}
                    label={c.name}
                    count={c.count}
                    open={open.has(key)}
                    onToggle={c.subcategories.length ? () => toggle(key) : undefined}
                    onClick={() => {
                      const leaving = alone(whole);
                      onCategory(leaving ? null : whole);
                      // Choosing a category shows its subcategories.
                      if (!leaving) setOpen((o) => new Set(o).add(key));
                    }}
                  />
                  {open.has(key) &&
                    c.subcategories.map((s) => {
                      const one = { category: c.name, subcategory: s.name };
                      return (
                        <Item
                          key={s.name}
                          depth={1}
                          {...state(categories, sameCategory, one)}
                          label={s.name}
                          count={s.count}
                          onClick={() => onCategory(alone(one) ? whole : one)}
                        />
                      );
                    })}
                </div>
              );
            })}
          </>
        )}
      </nav>
      <ScanProgress />
      <Update />
    </aside>
  );
}

/** A restart away from a newer version, once one has downloaded. */
function Update() {
  const [ready, setReady] = useState(false);
  useEffect(() => api.watchUpdateStatus((status) => setReady(status._tag === "Ready")), []);
  if (!ready) return null;
  return (
    <div className="shrink-0 border-t px-4 py-3">
      <button
        onClick={() => void api.installUpdate()}
        className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md border text-[13px] hover:bg-accent"
      >
        <CircleArrowUp className="size-3.5" />
        restart to update
      </button>
    </div>
  );
}

/** How far the scan has got, while there's one. */
function ScanProgress() {
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => api.watchProgress(setProgress), []);
  if (!progress) return null;
  return (
    <div className="shrink-0 border-t px-4 py-3 text-xs text-muted-foreground">
      <div className="flex justify-between">
        <span>{progress.stage}</span>
        <span className="tabular-nums">
          {formatCount(progress.done)} / {formatCount(progress.total)}
        </span>
      </div>
      <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-foreground transition-[width]"
          style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
        />
      </div>
    </div>
  );
}
