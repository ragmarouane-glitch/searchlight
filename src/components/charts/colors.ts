/** Chart colors (validated: CVD-safe, adjacent ΔE ≥ 26). Text never uses series colors. */
export const VIZ = {
  series1: "#257de0", // blue: organic, the client, AI visibility
  series2: "#f47230", // orange: paid (below 3:1 contrast, so it is always direct-labeled)
  track: "#cce3fd", // lighter step of the blue ramp, for meter tracks
  muted: "#c2c2c2", // de-emphasis (sparkline history)
  grid: "#e7e7e7",
  axis: "#c2c2c2",
  ink: "#191919",
  ink2: "#666666",
  up: "#006c10",
  down: "#c62a2b",
} as const;
