// What the results' columns are filtered by.
import type { Category, Picks, Place, Query } from "@/lib/api";

export type Filters = Pick<
  Query,
  "folders" | "categories" | "keys" | "pitch" | "tempo" | "duration"
>;

export const NO_PICKS = { include: [], exclude: [] };

export const NO_FILTERS: Filters = {
  folders: NO_PICKS,
  categories: NO_PICKS,
  keys: [],
  pitch: [null, null],
  tempo: [null, null],
  duration: [null, null],
};

/** Only `item`, or everything when there's none. */
export const only = <T>(item: T | null): Picks<T> =>
  item === null ? NO_PICKS : { include: [item], exclude: [] };

export const samePlace = (a: Place, b: Place) => a.folder === b.folder && a.dir === b.dir;
export const sameCategory = (a: Category, b: Category) =>
  a.category === b.category && a.subcategory === b.subcategory;
