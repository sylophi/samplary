// The filters on the results' columns, each in a popover under its header.
import { Check, ListFilter, Minus } from "lucide-react";
import { useRef, useState } from "react";

import type { Category, Key, Overview, Picks, Place, Range } from "@/lib/api";
import { type Filters, NO_PICKS, sameCategory, samePlace } from "@/lib/filters";
import { folderTree, type FolderNode } from "@/lib/folders";
import { formatCount } from "@/lib/format";

const isSet = (range: Range) => range[0] !== null || range[1] !== null;
const picked = (picks: Picks<unknown>) => picks.include.length + picks.exclude.length > 0;

interface Option<T> {
  item: T;
  name: string;
  /** Its name after those above it, which a search reads. */
  path: string;
  depth: number;
  count: number;
}

/** More matches than this wait for a longer search. */
const MOST_OPTIONS = 200;

/**
 * A list to pick from, down to its second level until it's searched. A
 * click includes an option, a second excludes it, a third lets it be.
 */
function PickList<T>({
  options,
  picks,
  same,
  onPicks,
}: {
  options: Option<T>[];
  picks: Picks<T>;
  same: (a: T, b: T) => boolean;
  onPicks: (picks: Picks<T>) => void;
}) {
  const [text, setText] = useState("");
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const shown = options
    .filter((o) =>
      searching ? words.every((w) => o.path.toLowerCase().includes(w)) : o.depth <= 1,
    )
    .slice(0, MOST_OPTIONS);
  const cycle = (item: T, included: boolean, excluded: boolean) => {
    const without = (items: readonly T[]) => items.filter((i) => !same(i, item));
    if (included) onPicks({ include: without(picks.include), exclude: [...picks.exclude, item] });
    else if (excluded) onPicks({ include: picks.include, exclude: without(picks.exclude) });
    else onPicks({ include: [...picks.include, item], exclude: picks.exclude });
  };
  return (
    <>
      <input
        type="text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="search"
        spellCheck={false}
        className="mb-1 h-7 w-full rounded-md border bg-transparent px-2 outline-none placeholder:text-muted-foreground focus:border-ring"
      />
      <div className="max-h-80 overflow-y-auto">
        {shown.map((o, i) => {
          const included = picks.include.some((i) => same(i, o.item));
          const excluded = picks.exclude.some((i) => same(i, o.item));
          return (
            <div
              // Two library folders can share a name, and so their paths.
              key={i}
              onClick={() => cycle(o.item, included, excluded)}
              className="flex h-7 items-center gap-2 rounded-md pr-2 hover:bg-accent"
              style={{ paddingLeft: 6 + (searching ? 0 : o.depth * 14) }}
            >
              <span
                className={`flex size-3.5 shrink-0 items-center justify-center rounded-sm border ${
                  included ? "border-foreground bg-foreground text-background" : "border-ring"
                }`}
              >
                {included && <Check className="size-3" strokeWidth={3} />}
                {excluded && <Minus className="size-3" strokeWidth={3} />}
              </span>
              <span
                className={`min-w-0 flex-1 truncate ${
                  excluded ? "text-muted-foreground line-through" : ""
                }`}
                title={o.path}
              >
                {o.name}
                {searching && o.depth > 0 && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    {o.path.slice(0, -o.name.length - 1)}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {formatCount(o.count)}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function folderOptions(overview: Overview): Option<Place>[] {
  return overview.folders.flatMap((folder) => {
    const below = (nodes: FolderNode[], depth: number): Option<Place>[] =>
      nodes.flatMap((node) => [
        {
          item: { folder: folder.id, dir: node.path },
          name: node.name,
          path: `${folder.name}/${node.path}`,
          depth,
          count: node.count,
        },
        ...below(node.children, depth + 1),
      ]);
    return [
      {
        item: { folder: folder.id, dir: null },
        name: folder.name,
        path: folder.name,
        depth: 0,
        count: folder.count,
      },
      ...below(folderTree(folder), 1),
    ];
  });
}

function categoryOptions(overview: Overview): Option<Category>[] {
  return overview.categories.flatMap((c) => [
    {
      item: { category: c.name, subcategory: null },
      name: c.name,
      path: c.name,
      depth: 0,
      count: c.count,
    },
    ...c.subcategories.map((s) => ({
      item: { category: c.name, subcategory: s.name },
      name: s.name,
      path: `${c.name} ${s.name}`,
      depth: 1,
      count: s.count,
    })),
  ]);
}

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const KEYS: Key[] = [false, true].flatMap((minor) => NOTES.map((_, pc): Key => [pc, minor]));

/** Every key, the major ones over the minor, to pick any number of. */
function KeyGrid({ keys, onKeys }: { keys: readonly Key[]; onKeys: (keys: Key[]) => void }) {
  return (
    <div className="grid grid-cols-6 gap-1">
      {KEYS.map(([pc, minor]) => {
        const on = keys.some((k) => k[0] === pc && k[1] === minor);
        return (
          <button
            key={`${pc}${minor}`}
            onClick={() =>
              onKeys(
                on ? keys.filter((k) => k[0] !== pc || k[1] !== minor) : [...keys, [pc, minor]],
              )
            }
            className={`h-7 w-9 rounded-md border text-xs ${
              on
                ? "bg-selected text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {NOTES[pc]}
            {minor && "m"}
          </button>
        );
      })}
    </div>
  );
}

const noteName = (midi: number) => `${NOTES[midi % 12]}${Math.floor(midi / 12) - 1}`;

/**
 * Where a slider's thumbs can sit, and the value at each place. A thumb at
 * its own end of the slider leaves that end of the range open.
 */
interface Scale {
  min: number;
  max: number;
  step: number;
  value: (at: number) => number;
  at: (value: number) => number;
}

const same = (x: number) => x;
const TEMPO: Scale = { min: 40, max: 220, step: 1, value: same, at: same };
/** MIDI notes, from C0 to C8. */
const NOTE: Scale = { min: 12, max: 108, step: 1, value: same, at: same };
/** From 10 ms to a minute, each step as many times longer. */
const LENGTH: Scale = {
  min: -2,
  max: 1.78,
  step: 0.01,
  value: (at) => Number((10 ** at).toPrecision(2)),
  at: Math.log10,
};

/**
 * A slider with a thumb for each end of a range. A press anywhere moves the
 * nearer thumb there, and a double click opens both ends.
 */
function RangeSlider({
  range,
  scale,
  onRange,
}: {
  range: Range;
  scale: Scale;
  onRange: (range: Range) => void;
}) {
  const { min, max, step } = scale;
  const at = (value: number | null, open: number) =>
    value === null ? open : Math.min(max, Math.max(min, scale.at(value)));
  const low = at(range[0], min);
  const high = at(range[1], max);
  const share = (at: number) => `${((at - min) / (max - min)) * 100}%`;
  /** The end being dragged, and the other, which stays where it was. */
  const drag = useRef<{ end: 0 | 1; other: number | null; otherAt: number } | null>(null);

  const slide = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const along = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const to = Math.min(max, min + Math.round((along * (max - min)) / step) * step);
    // A thumb dragged past the other becomes the other end.
    const below = d.end === 0 ? to <= d.otherAt : to < d.otherAt;
    onRange(
      below
        ? [to <= min ? null : scale.value(to), d.other]
        : [d.other, to >= max ? null : scale.value(to)],
    );
  };

  return (
    <div
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const rect = e.currentTarget.getBoundingClientRect();
        const to = min + ((e.clientX - rect.left) / rect.width) * (max - min);
        drag.current =
          to - low < high - to
            ? { end: 0, other: range[1], otherAt: high }
            : { end: 1, other: range[0], otherAt: low };
        slide(e);
      }}
      onPointerMove={slide}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={() => onRange([null, null])}
      className="relative my-1 flex h-5 items-center"
    >
      <div className="absolute inset-x-0 h-px bg-border" />
      <div
        className="absolute h-px bg-foreground"
        style={{ left: share(low), right: `calc(100% - ${share(high)})` }}
      />
      {[low, high].map((at, end) => (
        <div
          key={end}
          className="absolute size-2.5 -translate-x-1/2 rounded-full bg-foreground"
          style={{ left: share(at) }}
        />
      ))}
    </div>
  );
}

/** A range to slide to, or to type. */
function RangeFilter({
  range,
  scale,
  unit,
  onRange,
}: {
  range: Range;
  scale: Scale;
  unit: string;
  onRange: (range: Range) => void;
}) {
  const input = (end: 0 | 1) => (
    <input
      type="number"
      autoFocus={end === 0}
      min={0}
      step="any"
      value={range[end] ?? ""}
      onChange={(e) => {
        const value = e.target.value === "" ? null : Number(e.target.value);
        onRange(end === 0 ? [value, range[1]] : [range[0], value]);
      }}
      placeholder={end === 0 ? "min" : "max"}
      className="h-7 w-0 flex-1 [appearance:textfield] rounded-md border bg-transparent px-2 tabular-nums outline-none placeholder:text-muted-foreground focus:border-ring [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
  return (
    <div className="w-56">
      <RangeSlider range={range} scale={scale} onRange={onRange} />
      <div className="flex items-center gap-2 text-muted-foreground">
        {input(0)}
        to
        {input(1)}
        {unit}
      </div>
    </div>
  );
}

/** The button in a column's header that opens its filter. */
export function ColumnFilter({
  column,
  overview,
  filters,
  onFilter,
}: {
  column: "folder" | "category" | "pitch" | "bpm" | "length";
  overview: Overview | null;
  filters: Filters;
  onFilter: (change: Partial<Filters>) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = {
    folder: picked(filters.folders),
    category: picked(filters.categories),
    pitch: filters.keys.length > 0 || isSet(filters.pitch),
    bpm: isSet(filters.tempo),
    length: isSet(filters.duration),
  }[column];
  const clear = {
    folder: { folders: NO_PICKS },
    category: { categories: NO_PICKS },
    pitch: { keys: [], pitch: [null, null] },
    bpm: { tempo: [null, null] },
    length: { duration: [null, null] },
  } satisfies Record<typeof column, Partial<Filters>>;
  const anchor = `--filter-${column}`;
  return (
    <>
      <button
        title="Filter"
        popoverTarget={`filter-${column}`}
        style={{ anchorName: anchor }}
        className={`flex size-4 shrink-0 items-center justify-center self-center rounded hover:text-foreground ${
          active || open ? "text-foreground" : "text-faint-foreground"
        }`}
      >
        <ListFilter className="size-3" strokeWidth={active ? 3 : 2} />
      </button>
      <div
        id={`filter-${column}`}
        popover="auto"
        onToggle={(e) => setOpen(e.newState === "open")}
        style={{ positionAnchor: anchor }}
        className="inset-auto m-0 mt-1.5 rounded-xl border bg-background/95 p-3 text-left text-[13px] text-foreground shadow-floating backdrop-blur [position-area:bottom_span-right] [position-try-fallbacks:flip-inline]"
      >
        {open && (
          <>
            {column === "folder" && overview && (
              <div className="w-72">
                <PickList
                  options={folderOptions(overview)}
                  picks={filters.folders}
                  same={samePlace}
                  onPicks={(folders) => onFilter({ folders })}
                />
              </div>
            )}
            {column === "category" && overview && (
              <div className="w-56">
                <PickList
                  options={categoryOptions(overview)}
                  picks={filters.categories}
                  same={sameCategory}
                  onPicks={(categories) => onFilter({ categories })}
                />
              </div>
            )}
            {column === "pitch" && (
              <>
                <KeyGrid keys={filters.keys} onKeys={(keys) => onFilter({ keys })} />
                <RangeSlider
                  range={filters.pitch}
                  scale={NOTE}
                  onRange={(pitch) => onFilter({ pitch })}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{noteName(filters.pitch[0] ?? NOTE.min)}</span>
                  <span>{noteName(filters.pitch[1] ?? NOTE.max)}</span>
                </div>
              </>
            )}
            {column === "bpm" && (
              <RangeFilter
                range={filters.tempo}
                scale={TEMPO}
                unit="bpm"
                onRange={(tempo) => onFilter({ tempo })}
              />
            )}
            {column === "length" && (
              <RangeFilter
                range={filters.duration}
                scale={LENGTH}
                unit="s"
                onRange={(duration) => onFilter({ duration })}
              />
            )}
            {active && (
              <button
                onClick={() => onFilter(clear[column])}
                className="mt-2 h-7 w-full rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                clear
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
