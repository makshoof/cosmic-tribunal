export function EarthFallback({ reason }: { reason: string }) {
  return (
    <div className="earth-fallback">
      <div
        className="planet"
        role="img"
        aria-label="Earth, shown as a still disc when the three-dimensional view is unavailable."
      />
      <p className="fallback-note">{reason}</p>
    </div>
  );
}
