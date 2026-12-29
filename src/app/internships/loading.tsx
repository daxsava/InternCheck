export default function Loading() {
  return (
    <div className="felt bleed -mb-8 -mt-[calc(2rem+1px)] min-h-[80dvh] pb-20 pt-10 text-white sm:-mb-12 sm:-mt-[calc(3rem+1px)]">
      <p role="status" className="title">
        Loading…
      </p>
      <div aria-hidden="true" className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 animate-pulse bg-white/20" />
        ))}
      </div>
    </div>
  );
}
