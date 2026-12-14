"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { getCompanyIconSources } from "@/lib/company-branding";
import { cn } from "@/lib/utils";

const sizeClasses = {
  xs: "h-7 w-7 rounded-md text-[0.8125rem]",
  sm: "h-9 w-9 rounded-lg text-sm",
  md: "h-10 w-10 rounded-lg text-sm",
  lg: "h-14 w-14 rounded-xl text-lg",
};

function CompanyAvatarContent({
  name,
  sources,
}: {
  name: string;
  sources: string[];
}) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const source = sources[sourceIndex];
  const initial = (name || "C").slice(0, 1).toUpperCase();
  const imageRef = useRef<HTMLImageElement | null>(null);

  // A cached logo can finish loading before hydration, when React has not yet
  // attached onLoad; pick that case up here. The flag lives on the element, so
  // revealing a logo never costs a re-render.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 2) image.dataset.loaded = "true";
  }, [source]);

  return (
    <>
      {/* The initial stays underneath until a logo has actually loaded. */}
      <span>{initial}</span>
      {source && (
        <img
          key={source}
          ref={imageRef}
          src={source}
          loading="lazy"
          decoding="async"
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full bg-white object-contain p-[12%] opacity-0 transition-opacity duration-150 data-[loaded=true]:opacity-100"
          onLoad={(event) => {
            const image = event.currentTarget;
            // Some sites answer with a 1x1 placeholder instead of a 404.
            if (image.naturalWidth > 2) image.dataset.loaded = "true";
            else setSourceIndex((current) => current + 1);
          }}
          onError={() => setSourceIndex((current) => current + 1)}
        />
      )}
    </>
  );
}

export default function CompanyAvatar({
  name,
  website,
  size = "md",
  className,
}: {
  name: string;
  website?: string | null;
  size?: keyof typeof sizeClasses;
  className?: string;
}) {
  const sources = getCompanyIconSources(website);
  const sourceKey = sources.join("|") || "initial";

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden bg-surface-3 font-semibold text-fg ring-1 ring-inset ring-white/10",
        sizeClasses[size],
        className,
      )}
      title={name}
      aria-hidden="true"
    >
      <CompanyAvatarContent key={sourceKey} name={name} sources={sources} />
    </span>
  );
}
