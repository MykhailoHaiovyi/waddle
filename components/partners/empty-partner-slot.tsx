import Link from 'next/link';

export function EmptyPartnerSlot() {
  return (
    <Link
      href="/matches"
      className="group flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border p-10 text-center transition-colors hover:border-teal"
    >
      <span className="text-[30px] text-teal opacity-50">◈</span>
      <div>
        <p className="text-[13px] font-semibold text-text-dim">
          Add a second partner
        </p>
        <p className="mt-0.5 text-[11px] text-text-muted">
          Accept a request or browse matches
        </p>
      </div>
      <span className="rounded-lg border border-border px-4 py-1.5 text-sm text-text-dim transition-colors group-hover:border-teal group-hover:text-teal">
        Find matches →
      </span>
    </Link>
  );
}
