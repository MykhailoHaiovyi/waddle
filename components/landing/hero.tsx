import { DuckSvg } from '@/components/shared/duck-logo';

export function Hero() {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="mb-9 flex items-center justify-center gap-3">
        <DuckSvg className="h-13.5 w-12" />
        <span className="font-sans text-[1.75rem] font-bold tracking-[-0.03125rem] text-foreground">
          Pair<span className="text-teal">Waddle</span>
        </span>
      </div>

      <h1 className="mb-3.5 max-w-85 font-sans text-[1.375rem] font-bold leading-[1.35] text-foreground sm:max-w-105 sm:text-[1.625rem]">
        Find your dev accountability partner
      </h1>

      <p className="mb-9 max-w-90 text-[0.8125rem] leading-[1.7] text-text-dim">
        PairWaddle matches you with a developer who shares your stack and goals
        — so you can stay accountable, grow faster, and ship more consistently.
      </p>
    </div>
  );
}
