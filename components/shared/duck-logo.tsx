interface DuckLogoProps {
  className?: string;
}

export function DuckSvg({ className }: DuckLogoProps) {
  return (
    <svg
      viewBox="0 0 28 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <title id="duckLogoTitle">PairWaddle logo</title>
      {/* Body — light cyan-teal */}
      <ellipse cx="14" cy="24" rx="12.5" ry="8.5" fill="#7dd4ce" />
      {/* Head — deeper blue-teal */}
      <circle cx="14" cy="13" r="11" fill="#4a9ab2" />
      {/* Body-to-head blend */}
      <ellipse cx="14" cy="20.5" rx="12" ry="5" fill="#5bbcc4" />
      {/* Beak — coral */}
      <ellipse cx="14" cy="15.5" rx="5.5" ry="3.2" fill="#d94e48" />
      {/* Beak lower shadow */}
      <ellipse cx="14" cy="17" rx="4" ry="1.6" fill="#b83c36" opacity="0.45" />
      {/* Eyes */}
      <circle cx="8.8" cy="10.2" r="2.3" fill="#0d1c24" />
      <circle cx="19.2" cy="10.2" r="2.3" fill="#0d1c24" />
      {/* Eye highlights */}
      <circle cx="9.7" cy="9.3" r="0.75" fill="rgba(255,255,255,0.62)" />
      <circle cx="20.1" cy="9.3" r="0.75" fill="rgba(255,255,255,0.62)" />
    </svg>
  );
}
