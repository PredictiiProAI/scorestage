/* eslint-disable @next/next/no-img-element */
import type { JSX } from "react";
import { cx } from "./ui";

/** Illustrations: Microsoft Fluent Emoji 3D (MIT), see public/art/LICENSE. */
type P = { className?: string };

function Art({ src, className, alt = "" }: P & { src: string; alt?: string }) {
  return <img src={`/art/${src}.webp`} alt={alt} aria-hidden={!alt} draggable={false} className={cx("inline-block shrink-0 select-none object-contain", className)} />;
}

export const DancerIcon = (p: P) => <Art src="solo" {...p} />;
export const DuetIcon = (p: P) => <Art src="duet" {...p} />;
export const TrioIcon = (p: P) => <Art src="trio" {...p} />;
export const GroupIcon = (p: P) => <Art src="group" {...p} />;
export const AcroIcon = (p: P) => <Art src="acro" {...p} />;
export const JuryIcon = (p: P) => <Art src="jury" {...p} />;
export const TrophyIcon = (p: P) => <Art src="trophy" {...p} />;
export const MedalIcon = (p: P) => <Art src="medal" {...p} />;
export const StageMaskIcon = (p: P) => <Art src="stage" {...p} />;

const FORMAT_ICON: Record<string, (p: P) => JSX.Element> = { solo: DancerIcon, duet: DuetIcon, trio: TrioIcon };

export function FormatIcon({ format, count, ...p }: P & { format?: string | null; count?: number }) {
  const k = (format ?? "").trim().toLowerCase();
  const Icon = FORMAT_ICON[k] ?? (count === 1 ? DancerIcon : count === 2 ? DuetIcon : count === 3 ? TrioIcon : GroupIcon);
  return <Icon {...p} />;
}

export function StageIllustration({ className }: P) {
  return <img src="/art/stage.webp" alt="" aria-hidden draggable={false} className={cx("aspect-[8/5] select-none object-contain", className)} />;
}

export function PodiumIllustration({ className }: P) {
  return <img src="/art/podium.webp" alt="" aria-hidden draggable={false} className={cx("aspect-[8/5] select-none object-contain", className)} />;
}
