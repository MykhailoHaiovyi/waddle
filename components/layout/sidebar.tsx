'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { DuckSvg } from '@/components/shared/duck-logo';
import { LogoutButton } from '@/components/shared/logout-button';

import { useProfile } from '@/hooks/profile/use-profile';
import { useNavBadges } from '@/hooks/ui/use-nav-badges';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';

import { cn, initials } from '@/lib/utils';

import { routeQueries } from '@/routes/route-queries';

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
  const getPrefetchProps = useNavPrefetch(routeQueries);
  const { data: profile } = useProfile();
  const badges = useNavBadges();

  const user = {
    name: profile?.name ?? sessionUser.name,
    image: profile?.image ?? sessionUser.image,
    email: sessionUser.email,
  };

  const userInitials = initials(user.name);

  return (
    <aside className="hidden lg:flex w-60 flex-col fixed top-0 left-0 bottom-0 bg-surface border-r border-border z-40 shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-border shrink-0">
        <DuckSvg className="w-8 h-8.5" />
        <span className="font-dm-mono font-bold text-base tracking-tight text-[#e4e4e8]">
          Pair<span className="text-teal">Waddle</span>
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2.5 flex flex-col gap-1 overflow-y-auto">
        {navItems.map(({ id, href, activePrefix, label, icon: Icon }) => {
          const base = activePrefix ?? href;
          const isActive =
            pathname === href ||
            pathname.startsWith(`${base}/`) ||
            pathname === base;
          const count = badges[id] ?? 0;
          return (
            <Link
              key={id}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm border transition-colors',
                isActive
                  ? 'text-teal bg-teal-bg border-teal-border'
                  : 'text-text-muted border-transparent hover:text-[#e4e4e8] hover:bg-surface2',
              )}
              {...getPrefetchProps(id)}
            >
              <Icon className="w-4.5 h-4.5 shrink-0" />
              {label}
              {count > 0 && (
                <span className="ml-auto text-[0.625rem] font-bold leading-none bg-coral text-white rounded-full min-w-[1.125rem] h-[1.125rem] flex items-center justify-center px-1">
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </Link>
          );
        })}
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
