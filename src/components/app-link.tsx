"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";

/** Long enough to ignore a pointer passing over, short enough to beat the click. */
const HOVER_DELAY_MS = 60;

/**
 * next/link that loads a page when someone is about to open it.
 *
 * The default preloads every link on screen, which was about 35 requests for
 * one dashboard view and tripped the site's rate limit after a few pages. This
 * waits for a hover, focus or touch, then loads the whole page, so it's usually
 * ready by the time the click lands.
 */
export default function AppLink({
  prefetch,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  onTouchStart,
  ...props
}: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function want() {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setWanted(true), HOVER_DELAY_MS);
  }

  function forget() {
    window.clearTimeout(timer.current);
    setWanted(false);
  }

  return (
    <Link
      {...props}
      prefetch={prefetch ?? wanted}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        want();
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event);
        forget();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        want();
      }}
      onBlur={(event) => {
        onBlur?.(event);
        forget();
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event);
        setWanted(true);
      }}
    />
  );
}
