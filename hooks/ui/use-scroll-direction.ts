'use client';

import { useEffect, useRef, useState } from 'react';

type ScrollDirection = 'up' | 'down' | null;

export function useScrollDirection(
  threshold = 10,
  resetKey?: string,
): ScrollDirection {
  const [direction, setDirection] = useState<ScrollDirection>(null);
  // anchorY tracks the extreme scroll position in the current direction:
  // the peak (highest y) when going down, the trough (lowest y) when going up.
  // A direction change triggers only when scrollY moves threshold-px away from
  // this anchor, so slow scrolls feel responsive without jitter.
  const anchorY = useRef(0);
  const lastDir = useRef<ScrollDirection>(null);

  // Reset direction on route change so the nav is always visible on a fresh page
  useEffect(() => {
    if (window.scrollY <= 0) {
      setDirection(null);
      lastDir.current = 'up';
      anchorY.current = 0;
    }
  }, [resetKey]);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 1023px)');

    let ticking = false;

    function handleScroll() {
      const el = document.scrollingElement;
      const maxY = el ? el.scrollHeight - el.clientHeight : Infinity;
      // Clamp to [0, maxY] — iOS rubber-band overscroll at top produces
      // negative values, at bottom produces values beyond maxY.
      const y = Math.min(Math.max(window.scrollY, 0), maxY);

      if (y <= 0) {
        if (lastDir.current !== 'up') {
          lastDir.current = 'up';
          setDirection('up');
        }
        anchorY.current = 0;
        return;
      }

      if (lastDir.current === 'down' || lastDir.current === null) {
        // Track the peak while scrolling down
        anchorY.current = Math.max(anchorY.current, y);
        if (y < anchorY.current - threshold) {
          anchorY.current = y;
          lastDir.current = 'up';
          setDirection('up');
        }
      } else {
        // Track the trough while scrolling up
        anchorY.current = Math.min(anchorY.current, y);
        if (y > anchorY.current + threshold) {
          anchorY.current = y;
          lastDir.current = 'down';
          setDirection('down');
        }
      }
    }

    function onScroll() {
      if (!ticking) {
        requestAnimationFrame(() => {
          handleScroll();
          ticking = false;
        });
        ticking = true;
      }
    }

    function attach() {
      anchorY.current = window.scrollY;
      lastDir.current = 'up';
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    function detach() {
      window.removeEventListener('scroll', onScroll);
      ticking = false;
      setDirection(null);
      lastDir.current = null;
      anchorY.current = 0;
    }

    if (mql.matches) attach();

    function onMediaChange(e: MediaQueryListEvent) {
      if (e.matches) {
        attach();
      } else {
        detach();
      }
    }

    mql.addEventListener('change', onMediaChange);

    return () => {
      window.removeEventListener('scroll', onScroll);
      mql.removeEventListener('change', onMediaChange);
    };
  }, [threshold]);

  return direction;
}
