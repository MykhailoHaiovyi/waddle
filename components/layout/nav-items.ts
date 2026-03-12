import {
  CalendarDays,
  LayoutDashboard,
  type LucideIcon,
  Search,
  Settings,
  Trophy,
  UserCircle,
  Users,
} from 'lucide-react';

type NavItem = {
  id: string;
  href: string;
  activePrefix?: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  {
    id: 'dashboard',
    href: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'discover',
    href: '/matches/discover',
    activePrefix: '/matches',
    label: 'Find Match',
    icon: Search,
  },
  { id: 'partner', href: '/partner', label: 'My Partner', icon: Users },
  { id: 'sessions', href: '/sessions', label: 'Sessions', icon: CalendarDays },
  {
    id: 'achievements',
    href: '/achievements',
    label: 'Achievements',
    icon: Trophy,
  },
  { id: 'profile', href: '/profile', label: 'Profile', icon: UserCircle },
  {
    id: 'account',
    href: '/account-preferences',
    label: 'Account',
    icon: Settings,
  },
];
