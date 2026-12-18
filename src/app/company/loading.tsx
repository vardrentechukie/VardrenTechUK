export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="grid gap-4 p-4 sm:p-6">
      <span className="sr-only">Loading</span>
      <div className="h-7 w-48 animate-pulse rounded-md bg-surface-hover" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((key) => <div key={key} className="h-24 animate-pulse rounded-lg bg-surface-hover" />)}</div>
      <div className="h-64 animate-pulse rounded-lg bg-surface-hover" />
    </div>
  );
}
