export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl">
      <p role="status" className="title">
        Loading…
      </p>
      <div aria-hidden="true" className="mt-8 h-44 animate-pulse rounded-2xl bg-brand-soft" />
    </div>
  );
}
