'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const tabs = [
  { href: '/dashboard', label: 'Home', icon: '⌂' },
  { href: '/matches', label: 'Match', icon: '⟳' },
  { href: '/partner', label: 'Partner', icon: '◈' },
  { href: '/sessions', label: 'Sessions', icon: '▦' },
  { href: '/profile', label: 'Profile', icon: '◉' },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border flex z-100 pb-[env(safe-area-inset-bottom,0)]">
      {tabs.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            'flex-1 flex flex-col items-center justify-center pt-2.25 pb-1.75 gap-0.75 text-[9px] transition-colors select-none',
            pathname === href || pathname.startsWith(`${href}/`)
              ? 'text-teal'
              : 'text-text-muted',
          )}
        >
          <span className="text-[18px] leading-none">{icon}</span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
