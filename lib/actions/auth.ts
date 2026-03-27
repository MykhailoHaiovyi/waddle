'use server';

import { redirect } from 'next/navigation';

import { z } from 'zod';

import { signIn } from '@/lib/auth';

export async function signInWithGitHub() {
  await signIn('github', { redirectTo: '/dashboard' });
}

export async function signInWithGoogle() {
  await signIn('google', { redirectTo: '/dashboard' });
}

export async function signInWithEmail(formData: FormData) {
  const parsed = z.string().email().safeParse(formData.get('email'));
  if (!parsed.success) redirect('/?error=InvalidEmail');
  await signIn('resend', { email: parsed.data, redirectTo: '/dashboard' });
}
