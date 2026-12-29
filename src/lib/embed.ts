export type EmbedLayout = "vertical" | "horizontal" | "grid" | "icons";
export type EmbedTheme = "dark" | "light" | "transparent";

/** Suggested iframe height in px for a layout and link count. */
export function embedHeight(layout: EmbedLayout, count: number): number {
  const n = Math.max(count, 1);
  if (layout === "vertical") return 24 + n * 56;
  if (layout === "grid") return 24 + Math.ceil(n / 3) * 104;
  if (layout === "icons") return 72;
  return 96;
}
