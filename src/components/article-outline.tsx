"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Heading = {
  id: string;
  text: string;
  level: number;
};

/** "On this page" outline built from the rendered article's H1–H5 headings. */
export default function ArticleOutline({ articleId }: { articleId: string }) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".article-content h1, .article-content h2, .article-content h3, .article-content h4, .article-content h5"
        )
      );

      const collected = nodes
        .map((node, index) => {
          const text = node.textContent?.trim() || "";
          if (!text) return null;

          const id =
            node.id ||
            `${text
              .toLowerCase()
              .replace(/[^a-z0-9\s-]/g, "")
              .trim()
              .replace(/\s+/g, "-")}-${index}`;

          node.id = id;

          return {
            id,
            text,
            level: Number(node.tagName.replace("H", "")),
          };
        })
        .filter(Boolean) as Heading[];

      setHeadings(collected);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [articleId]);

  useEffect(() => {
    if (headings.length === 0 || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "0px 0px -70% 0px" },
    );

    for (const heading of headings) {
      const node = document.getElementById(heading.id);
      if (node) observer.observe(node);
    }

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 2) return null;

  const minLevel = Math.min(...headings.map((heading) => heading.level));

  return (
    <nav aria-label="On this page">
      <p className="mb-2 text-[0.8125rem] font-medium text-fg-3">On this page</p>
      <ul className="max-h-[50vh] space-y-0.5 overflow-y-auto border-l border-line">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              className={cn(
                "-ml-px block border-l py-1 pr-2 text-sm leading-snug transition-colors",
                activeId === heading.id
                  ? "border-accent text-fg"
                  : "border-transparent text-fg-3 hover:text-fg",
              )}
              style={{ paddingLeft: `${0.75 + (heading.level - minLevel) * 0.75}rem` }}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
