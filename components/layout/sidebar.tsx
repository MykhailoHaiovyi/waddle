'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { DuckSvg } from '@/components/shared/duck-logo';
import { LogoutButton } from '@/components/shared/logout-button';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '⌂' },
  { href: '/matches', label: 'Find Match', icon: '⟳' },
  { href: '/partner', label: 'My Partner', icon: '◈' },
  { href: '/sessions', label: 'Sessions', icon: '▦' },
  { href: '/achievements', label: 'Achievements', icon: '✦' },
  { href: '/profile', label: 'Profile', icon: '◉' },
];

interface SidebarProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();

  const initials = useMemo(
    () =>
      user.name
        ? user.name
            .split(' ')
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase()
        : '?',
    [user.name],
  );

  return (
    <aside className="hidden lg:flex w-55 flex-col fixed top-0 left-0 bottom-0 bg-surface border-r border-border z-100 shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-3.5 py-4.5 border-b border-border shrink-0">
        <DuckSvg className="w-7 h-7.5" />
        <span className="font-dm-mono font-bold text-[15px] tracking-tight text-[#e4e4e8]">
          Wad<span className="text-teal">dle</span>
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 flex flex-col gap-0.5 overflow-y-auto">
        {navItems.map(({ href, label, icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] border transition-colors',
              pathname === href || pathname.startsWith(`${href}/`)
                ? 'text-teal bg-teal-bg border-teal-border'
                : 'text-text-muted border-transparent hover:text-[#e4e4e8] hover:bg-surface2',
            )}
          >
            <span className="w-4.5 text-center text-[15px] shrink-0">
              {icon}
            </span>
            {label}
          </Link>
        ))}
      </nav>

      {/* User section */}
      <div className="p-2 border-t border-border shrink-0">
        <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-surface2 border border-border mb-1.5 cursor-default">
          {user.image ? (
            <Image
              width={32}
              height={32}
              src={user.image}
              alt={user.name ?? 'avatar'}
              className="rounded-md object-cover shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-md bg-teal flex items-center justify-center text-[#0c0c0c] text-xs font-bold shrink-0">
              {initials}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="font-dm-mono font-semibold text-xs text-[#e4e4e8] truncate">
              {user.name ?? 'User'}
            </div>
            {user.email && (
              <div className="text-text-muted text-[10px] truncate">
                {user.email}
              </div>
            )}
          </div>
        </div>
        <LogoutButton />
      </div>
    </aside>
  );
}
