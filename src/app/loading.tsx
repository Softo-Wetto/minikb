export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="page animate-fade-in"
      // Fades in after a short pause, so quick page loads never flash a skeleton.
      style={{ animationDelay: "150ms", animationDuration: "240ms" }}
    >
      <div className="skeleton mb-2 h-8 w-56" />
      <div className="skeleton mb-8 h-4 w-80 max-w-full" />
      <div className="panel overflow-hidden">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-line px-4 py-4 last:border-b-0">
            <div className="skeleton h-4 flex-1" />
            <div className="skeleton hidden h-4 w-24 sm:block" />
            <div className="skeleton hidden h-4 w-20 sm:block" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading page…</span>
    </div>
  );
}
