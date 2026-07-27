import { useEffect, useState } from "react";

interface Props {
  name: string;
  url?: string;
  emoji?: string;
  className?: string;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

// Avatar with a resilient fallback chain: valid image → emoji → initials.
// A broken image URL silently falls back without showing a broken-image icon
// and without any layout shift (the container size is fixed by CSS).
export function Avatar({ name, url, emoji, className }: Props) {
  const [failed, setFailed] = useState(false);

  // Retry the image if the URL changes (e.g. navigating between entries).
  useEffect(() => setFailed(false), [url]);

  const showImage = Boolean(url) && !failed;
  const classes = `avatar${className ? ` ${className}` : ""}`;

  return (
    <span className={classes} aria-hidden="true">
      {showImage ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : emoji ? (
        <span className="avatar__emoji">{emoji}</span>
      ) : (
        <span className="avatar__initials">{initials(name)}</span>
      )}
    </span>
  );
}
