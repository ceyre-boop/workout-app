import Image from "next/image";
import { thumb } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * A coach's own YouTube thumbnail, cropped to fill its box. hqdefault is 4:3
 * with the 16:9 frame letterboxed inside it; scaling by 4/3 crops the bars.
 */
export function Thumb({
  videoId,
  alt,
  className,
  priority,
}: {
  videoId: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-surface-2", className)}>
      <Image
        src={thumb(videoId)}
        alt={alt}
        fill
        sizes="(max-width: 512px) 50vw, 256px"
        className="scale-[1.34] object-cover grayscale-[35%] contrast-110"
        priority={priority}
      />
    </div>
  );
}
