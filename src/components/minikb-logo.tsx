import { cn } from "@/lib/utils";

type MiniKbLogoProps = {
  className?: string;
  markClassName?: string;
  showWordmark?: boolean;
  wordmarkClassName?: string;
};

export default function MiniKbLogo({
  className,
  markClassName,
  showWordmark = true,
  wordmarkClassName,
}: MiniKbLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "grid h-7 w-7 shrink-0 place-items-center rounded-md bg-gradient-to-br from-orange-500 to-orange-700 shadow-sm shadow-black/40",
          markClassName,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
          <path
            d="M6 3.75h8.25L18.5 8v12.25H6V3.75Z"
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M14 3.75V8.2h4.5" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.6" strokeLinejoin="round" />
          <path
            d="M8.75 11.5h5.5M8.75 14.5h7M8.75 17.5h4"
            stroke="#fff"
            strokeOpacity="0.9"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>

      {showWordmark && (
        <span className={cn("text-[0.9375rem] font-semibold tracking-tight text-fg", wordmarkClassName)}>
          MiniKB
        </span>
      )}
    </span>
  );
}
