'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useVirtualizer } from '@tanstack/react-virtual';
import { Check, ChevronDown } from 'lucide-react';

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

import { cn } from '@/lib/utils';

type Option = { value: string; label: string };

type VirtualizedSelectProps = {
  options: Option[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  'aria-label'?: string;
};

const ITEM_HEIGHT = 32;
const LIST_HEIGHT = 240;

export function VirtualizedSelect({
  options,
  value,
  onValueChange,
  placeholder = 'Select...',
  'aria-label': ariaLabel,
}: VirtualizedSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const parentRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    if (!search) return options;
    const q = search.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 5,
  });

  // Force remeasure after Radix portal mounts and lays out
  // Force remeasure after Radix portal mounts, then scroll to selected item
  useEffect(() => {
    if (!open) return;
    let raf2: number;
    const raf1 = requestAnimationFrame(() => {
      virtualizer.measure();
      raf2 = requestAnimationFrame(() => {
        if (value) {
          const idx = filtered.findIndex((o) => o.value === value);
          if (idx > 0) {
            virtualizer.scrollToIndex(idx, { align: 'center' });
          }
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [open]);

  const selectedLabel = options.find((o) => o.value === value)?.label;

  const handleSelect = useCallback(
    (optionValue: string) => {
      onValueChange?.(optionValue);
      setOpen(false);
    },
    [onValueChange],
  );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch('');
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          className={cn(
            'flex h-11 w-full items-center justify-between whitespace-nowrap rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background focus:outline-none focus:ring-1 focus:ring-ring',
            selectedLabel ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          <span className="line-clamp-1">{selectedLabel ?? placeholder}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        className="w-(--radix-popover-trigger-width) p-0"
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder="Search..."
            autoFocus={false}
          />

          <CommandList className="max-h-none overflow-hidden">
            {filtered.length === 0 && (
              <CommandEmpty>No results found.</CommandEmpty>
            )}

            <CommandGroup>
              <div
                ref={parentRef}
                className="overflow-y-auto"
                style={{ height: LIST_HEIGHT }}
              >
                <div
                  style={{
                    height: virtualizer.getTotalSize(),
                    width: '100%',
                    position: 'relative',
                  }}
                >
                  {virtualizer.getVirtualItems().map((virtual) => {
                    const option = filtered[virtual.index];
                    const isSelected = option.value === value;
                    return (
                      <CommandItem
                        key={option.value}
                        value={option.value}
                        onSelect={handleSelect}
                        className="absolute left-0 top-0 w-full"
                        style={{
                          height: virtual.size,
                          transform: `translateY(${virtual.start}px)`,
                        }}
                      >
                        <span className="truncate">{option.label}</span>
                        {isSelected && (
                          <Check className="ml-auto h-4 w-4 shrink-0" />
                        )}
                      </CommandItem>
                    );
                  })}
                </div>
              </div>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
