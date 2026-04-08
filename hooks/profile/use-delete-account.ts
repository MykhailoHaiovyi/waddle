'use client';

import { useMutation } from '@tanstack/react-query';

import { deleteAccount } from '@/lib/actions/profile';

export function useDeleteAccount() {
  return useMutation({
    mutationFn: () => deleteAccount(),
  });
}
