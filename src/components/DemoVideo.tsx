"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "./ui";

export function DemoVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.volume === 0) v.volume = 1;
  };
  return (
    <div className="mx-auto flex w-full max-w-[390px] shrink-0 flex-col items-center gap-3">
      <video
        ref={ref}
        src={src}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        onVolumeChange={(e) => setMuted(e.currentTarget.muted || e.currentTarget.volume === 0)}
        className="w-full rounded-[1.75rem] bg-black shadow-[0_20px_60px_-20px_#7c3aed] ring-1 ring-white/15"
      />
      <Button type="button" variant="secondary" size="sm" onClick={toggle} aria-pressed={muted}>
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        {muted ? "Pornește muzica" : "Oprește muzica"}
      </Button>
    </div>
  );
}
