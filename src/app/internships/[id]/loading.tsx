export default function Loading() {
  return (
    <div>
      <p role="status" className="title">
        Loading…
      </p>
      <div aria-hidden="true" className="mt-8 h-72 max-w-3xl animate-pulse bg-brand-soft" />
    </div>
  );
}
