import { DuckSvg } from '@/components/shared/duck-logo';

export function Hero() {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="mb-9 flex items-center justify-center gap-3">
        <DuckSvg className="h-[54px] w-12" />
        <span className="font-sans text-[28px] font-bold tracking-[-0.5px] text-foreground">
          Wad<span className="text-teal">dle</span>
        </span>
      </div>

      <h1 className="mb-3.5 max-w-[340px] font-sans text-[22px] font-bold leading-[1.35] text-foreground sm:max-w-[420px] sm:text-[26px]">
        Find your dev accountability partner
      </h1>

      <p className="mb-9 max-w-[360px] text-[13px] leading-[1.7] text-text-dim">
        Waddle matches you with a developer who shares your stack and goals — so
        you can stay accountable, grow faster, and ship more consistently.
      </p>
    </div>
  );
}
