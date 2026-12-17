export function imageLayout(width: unknown, alignment: unknown) {
  const percent =
    typeof width === "number" && Number.isFinite(width)
      ? Math.min(100, Math.max(20, width))
      : 100;
  return {
    width: `${percent}%`,
    maxWidth: "100%",
    marginLeft: alignment === "right" || alignment === "center" ? "auto" : "0",
    marginRight: alignment === "left" || alignment === "center" ? "auto" : "0",
  };
}
