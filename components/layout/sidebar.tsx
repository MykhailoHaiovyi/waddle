'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useQueryClient } from '@tanstack/react-query';

import { DuckSvg } from '@/components/shared/duck-logo';
import { LogoutButton } from '@/components/shared/logout-button';

import { achievementsKey } from '@/hooks/use-achievements';
import { useProfile } from '@/hooks/use-profile';
import { getAchievementsPageData } from '@/lib/actions/achievements';

import { cn, initials } from '@/lib/utils';

import { navItems } from './nav-items';

interface SidebarProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

export function Sidebar({ user: sessionUser }: SidebarProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();

  const user = {
    name: profile?.name ?? sessionUser.name,
    image: profile?.image ?? sessionUser.image,
    email: sessionUser.email,
  };

  const userInitials = initials(user.name);

  return (
    <aside className="hidden lg:flex w-60 flex-col fixed top-0 left-0 bottom-0 bg-surface border-r border-border z-100 shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-border shrink-0">
        <DuckSvg className="w-8 h-8.5" />
        <span className="font-dm-mono font-bold text-base tracking-tight text-[#e4e4e8]">
          Wad<span className="text-teal">dle</span>
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2.5 flex flex-col gap-1 overflow-y-auto">
        {navItems.map(({ id, href, label, icon: Icon }) => (
          <Link
            key={id}
            href={href}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm border transition-colors',
              pathname === href || pathname.startsWith(`${href}/`)
                ? 'text-teal bg-teal-bg border-teal-border'
                : 'text-text-muted border-transparent hover:text-[#e4e4e8] hover:bg-surface2',
            )}
            onMouseEnter={
              id === 'achievements'
                ? () => {
                    queryClient.prefetchQuery({
                      queryKey: achievementsKey,
                      queryFn: getAchievementsPageData,
                      staleTime: 5 * 60 * 1000,
                    });
                  }
                : undefined
            }
          >
            <Icon className="w-4.5 h-4.5 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>

      {/* User section */}
      <div className="p-2.5 border-t border-border shrink-0">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-md bg-surface2 border border-border mb-2 cursor-default">
          {user.image ? (
            <Image
              width={64}
              height={64}
              src={user.image}
              alt={user.name ?? 'avatar'}
              className="h-9 w-9 rounded-md object-cover shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-md bg-teal flex items-center justify-center text-[#0c0c0c] text-sm font-bold shrink-0">
              {userInitials}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="font-dm-mono font-semibold text-sm text-[#e4e4e8] truncate">
              {user.name ?? 'User'}
            </div>
            {user.email && (
              <div className="text-text-muted text-xs truncate">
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
