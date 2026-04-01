'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { VirtualizedSelect } from '@/components/shared/virtualized-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

import { useInvalidate } from '@/hooks/use-invalidate';

import { updateProfile } from '@/lib/actions/profile';
import {
  EXPERIENCE_LEVELS,
  GOAL_TYPES,
  normalizeTimezone,
  TECH_SKILLS_BY_CATEGORY,
  timezones,
  xpToLevel,
} from '@/lib/constants';
import { cn, initials } from '@/lib/utils';
import type { ProfileData } from '@/lib/validations/profile';
import { profileSchema } from '@/lib/validations/profile';

import type { ProfileUser } from '@/types';

export function ProfileForm({ user }: { user: ProfileUser }) {
  const invalidate = useInvalidate();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const defaultValues = useMemo(
    () => ({
      name: user.name ?? '',
      bio: user.bio ?? '',
      experience: user.experience as ProfileData['experience'],
      skills: user.skills.map((s) => s.skill.name),
      goals: user.goals.map((g) => g.goal) as ProfileData['goals'],
      timezone: normalizeTimezone(
        user.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
      contactInfo: user.contactInfo ?? '',
      isLooking: user.isLooking,
    }),
    [user],
  );

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty, isValid },
  } = useForm<ProfileData>({
    defaultValues,
    resolver: zodResolver(profileSchema),
    mode: 'onChange',
  });

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues]);

  const onSubmit = async (data: ProfileData) => {
    if (!isDirty || !isValid) return;

    setSaving(true);
    setMessage(null);

    let result: Awaited<ReturnType<typeof updateProfile>>;
    try {
      result = await updateProfile(data);
    } catch {
      toast.error('Failed to save profile. Please try again.');
      setSaving(false);
      return;
    }

    setSaving(false);

    if ('error' in result) {
      setMessage({
        type: 'error',
        text: result.error ?? 'Something went wrong',
      });
    } else {
      setMessage({ type: 'success', text: 'Profile saved!' });
      invalidate.profile();
      invalidate.matches();
      invalidate.partners();
      invalidate.achievements();
    }
  };

  const level = xpToLevel(user.xp);
  const userInitials = initials(user.name);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="rounded-lg border border-border bg-surface p-5">
        {/* Avatar + level */}
        <div className="mb-5 flex items-center gap-4">
          {user.image ? (
            <Image
              src={user.image}
              alt={user.name ?? 'Avatar'}
              width={128}
              height={128}
              className="h-16 w-16 rounded-full border-2 border-teal"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-teal bg-teal-bg text-lg font-bold text-teal">
              {userInitials}
            </div>
          )}

          <div>
            <p className="text-lg font-semibold text-foreground">
              {user.name ?? 'Unnamed'}
            </p>
            <span className="inline-block rounded-full border border-duck-blue-border bg-duck-blue-bg px-2.5 py-0.5 text-[0.6875rem] font-bold text-duck-blue">
              Level {level}
            </span>
          </div>
        </div>

        {/* Display name */}
        <div className="mb-4">
          <Label
            htmlFor="profile-name"
            className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted"
          >
            Display name
          </Label>
          <Input id="profile-name" {...register('name')} />
          {errors.name && (
            <p className="mt-1 text-xs text-coral">{errors.name.message}</p>
          )}
        </div>

        {/* Bio */}
        <div className="mb-4">
          <Label
            htmlFor="profile-bio"
            className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted"
          >
            What are you currently working on?
          </Label>
          <Textarea id="profile-bio" {...register('bio')} rows={3} />
          {errors.bio && (
            <p className="mt-1 text-xs text-coral">{errors.bio.message}</p>
          )}
        </div>

        {/* Experience level */}
        <div className="mb-4">
          <Label className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted">
            Experience level
          </Label>
          <Controller
            name="experience"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger aria-label="Experience level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPERIENCE_LEVELS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        {/* Goals */}
        <div className="mb-4">
          <Label className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted">
            Goals
          </Label>
          {errors.goals && (
            <p className="mb-1 text-xs text-coral">{errors.goals.message}</p>
          )}
          <Controller
            name="goals"
            control={control}
            render={({ field }) => (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {GOAL_TYPES.map(({ value, label }) => {
                  const selected = field.value.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        field.onChange(
                          selected
                            ? field.value.filter((g) => g !== value)
                            : [...field.value, value],
                        )
                      }
                      className={cn(
                        'cursor-pointer rounded-lg border p-4 text-left text-sm font-medium transition-colors',
                        selected
                          ? 'border-teal bg-teal-bg text-teal'
                          : 'border-border text-text-dim hover:border-border-hv',
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </div>

        {/* Tech stack */}
        <div className="mb-4">
          <Label className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted">
            Tech stack
          </Label>
          {errors.skills && (
            <p className="mb-1 text-xs text-coral">{errors.skills.message}</p>
          )}
          <Controller
            name="skills"
            control={control}
            render={({ field }) => (
              <div className="flex max-h-72 flex-col gap-4 overflow-y-auto pr-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal [&::-webkit-scrollbar-track]:bg-surface2 [&::-webkit-scrollbar]:w-1.5">
                {Object.entries(TECH_SKILLS_BY_CATEGORY).map(
                  ([category, categorySkills]) => (
                    <div key={category}>
                      <p className="mb-2 text-[0.6875rem] uppercase tracking-wide text-text-muted">
                        {category}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {categorySkills.map((skill) => {
                          const selected = field.value.includes(skill);
                          return (
                            <button
                              key={skill}
                              type="button"
                              onClick={() =>
                                field.onChange(
                                  selected
                                    ? field.value.filter((s) => s !== skill)
                                    : [...field.value, skill],
                                )
                              }
                              className={cn(
                                'cursor-pointer rounded-full border px-4 py-2.5 text-sm transition-colors',
                                selected
                                  ? 'border-teal bg-teal-bg text-teal'
                                  : 'border-border text-text-dim hover:border-border-hv',
                              )}
                            >
                              {skill}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          />
        </div>

        {/* Timezone */}
        <div className="mb-4">
          <Label className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted">
            Timezone
          </Label>
          <Controller
            name="timezone"
            control={control}
            render={({ field }) => (
              <VirtualizedSelect
                options={timezones}
                value={field.value}
                onValueChange={field.onChange}
                placeholder="Select timezone"
                aria-label="Timezone"
              />
            )}
          />
        </div>

        {/* Contact preference */}
        <div className="mb-4">
          <Label className="mb-1.5 text-[0.6875rem] uppercase tracking-wide text-text-muted">
            Contact preference
          </Label>
          <Input
            {...register('contactInfo')}
            placeholder="Discord handle, Twitter, etc."
          />
        </div>

        {/* Looking for partner switch */}
        <div className="flex items-center justify-between border-t border-border pt-4">
          <div>
            <Label className="text-sm text-foreground">
              Actively looking for a partner
            </Label>
            {user.activePartnersCount >= user.maxPartners && (
              <p className="mt-0.5 text-xs text-text-muted">
                You've reached your partner limit ({user.maxPartners}/
                {user.maxPartners})
              </p>
            )}
          </div>
          <Controller
            name="isLooking"
            control={control}
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={
                  !field.value && user.activePartnersCount >= user.maxPartners
                }
                aria-label="Actively looking for a partner"
              />
            )}
          />
        </div>
      </div>

      {/* Save button + message */}
      <div className="flex items-center gap-3">
        <Button
          type="submit"
          disabled={saving || !isDirty || !isValid}
          className="cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save changes'}
        </Button>

        {message && (
          <p
            className={cn(
              'text-sm',
              message.type === 'success' ? 'text-teal' : 'text-coral',
            )}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
