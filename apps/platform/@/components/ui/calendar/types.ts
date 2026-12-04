export type WithoutChildren<T> = T extends unknown
  ? Omit<T, "child" | "children">
  : never;
