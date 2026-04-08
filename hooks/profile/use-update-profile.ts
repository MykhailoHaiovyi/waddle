'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { updateProfile } from '@/lib/actions/profile';
import type { ProfileData } from '@/lib/validations/profile';

export function useUpdateProfile() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (data: ProfileData) => updateProfile(data),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.profile();
      invalidate.matches();
      invalidate.partners();
      invalidate.achievements();
    },
  });
}
