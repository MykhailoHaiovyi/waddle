'use client';

import { signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';

export function LogoutButton() {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => signOut({ callbackUrl: '/' })}
      className="w-full justify-start gap-2.5 px-2.5 text-[13px] text-text-muted cursor-pointer hover:text-[#e4e4e8] hover:bg-surface2"
    >
      <span className="text-[15px]">⎋</span>
      Sign out
    </Button>
  );
}
