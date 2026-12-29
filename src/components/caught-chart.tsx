import metrics from "@/lib/detector/metrics.json";

/** One square for each scam in the test, from the real training results. */
export function CaughtChart() {
  const { tp, fn } = metrics.test.short.low;
  const squares = Array.from({ length: tp + fn }, (_, i) => i < tp);
  return (
    <figure className="panel">
      <div role="img" aria-label={`${tp} of ${tp + fn} test scams were caught by the model alone, and ${fn} were missed`} className="grid grid-cols-12 gap-1.5 sm:grid-cols-[repeat(14,1fr)]">
        {squares.map((caught, i) => (
          <span key={i} className={`aspect-square rounded-[3px] ${caught ? "bg-brand" : "border-2 border-danger"}`} />
        ))}
      </div>
      <figcaption className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-medium">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-4 rounded-[3px] bg-brand" />
          {tp} scams caught
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-4 rounded-[3px] border-2 border-danger" />
          {fn} missed
        </span>
        <span className="basis-full text-sm text-muted">
          Each square is one of {tp + fn} real scam ads the model had never seen. It read the first 80 words, without our rules.
        </span>
      </figcaption>
    </figure>
  );
}
