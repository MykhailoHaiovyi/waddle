'use client';

import {
  CalendarDays,
  LayoutDashboard,
  type LucideIcon,
  Search,
  UserCircle,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const tabs: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/matches/discover', label: 'Find Match', icon: Search },
  { href: '/partner', label: 'Partner', icon: Users },
  { href: '/sessions', label: 'Sessions', icon: CalendarDays },
  { href: '/profile', label: 'Profile', icon: UserCircle },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border flex z-100 pb-[env(safe-area-inset-bottom,0)]">
      {tabs.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            'flex-1 flex flex-col items-center justify-center pt-2.5 pb-2 gap-1 text-[0.6875rem] transition-colors select-none',
            pathname === href || pathname.startsWith(`${href}/`)
              ? 'text-teal'
              : 'text-text-muted',
          )}
        >
          <Icon className="w-5 h-5" />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
