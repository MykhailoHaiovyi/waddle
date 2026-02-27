const features = [
  { icon: '🎯', label: 'Smart matching by stack, goals & timezone' },
  { icon: '🔥', label: 'Streak tracking to keep momentum going' },
  { icon: '▦', label: 'Log sessions: pair programming, code review & more' },
];

export function FeatureList() {
  return (
    <ul className="mb-10 flex w-full max-w-xs flex-col gap-2.5">
      {features.map(({ icon, label }) => (
        <li
          key={label}
          className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3.5 py-3 text-left text-[12px] text-text-dim"
        >
          <span className="w-[22px] shrink-0 text-center text-base">
            {icon}
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}
