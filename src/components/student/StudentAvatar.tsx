import {
  AVATAR_PRESET_MAP,
  DEFAULT_AVATAR_KEY,
} from "@/lib/gamification";

interface StudentAvatarProps {
  avatarUrl?: string | null;
  alt?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-base",
  md: "h-10 w-10 text-xl",
  lg: "h-14 w-14 text-3xl",
  xl: "h-20 w-20 text-4xl",
};

export function StudentAvatar({
  avatarUrl,
  alt = "อวตารนักเรียน",
  size = "md",
  className = "",
}: StudentAvatarProps) {
  const safeVal = avatarUrl?.trim() || DEFAULT_AVATAR_KEY;

  if (safeVal.startsWith("https://") || safeVal.startsWith("http://")) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={safeVal}
        alt={alt}
        className={`shrink-0 rounded-full object-cover border border-border ${SIZE_CLASSES[size]} ${className}`.trim()}
      />
    );
  }

  const preset =
    AVATAR_PRESET_MAP.get(safeVal) ?? AVATAR_PRESET_MAP.get(DEFAULT_AVATAR_KEY)!;

  return (
    <span
      role="img"
      aria-label={alt}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-border select-none ${preset.bgClass} ${SIZE_CLASSES[size]} ${className}`.trim()}
    >
      {preset.emoji}
    </span>
  );
}
