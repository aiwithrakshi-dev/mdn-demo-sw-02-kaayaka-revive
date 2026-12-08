import { useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const surfaces = [
  ".page-heading",
  ".detail-title",
  ".stat-grid > *",
  ".dashboard-middle > *",
  ".ops-page > .panel",
  ".ops-sequence-card",
  ".hero-copy",
  ".hero-preview",
  ".auth-card",
  ".auth-proof",
  ".quote-brandline",
  ".quote-card",
  ".simple-card",
  ".legal-wrap",
  ".inbox-workspace",
  ".schedule-toolbar",
  ".pipeline-board",
].join(",");

/** A short progressive enhancement: content remains visible even before JS runs. */
export function MotionSurface({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", mediaContext => {
        let observer: MutationObserver | undefined;
        // Delayed callbacks must belong to this child context, not its ancestor.
        // Registering the parent from inside matchMedia creates a cleanup cycle.
        mediaContext.add("reveal", () => {
          const targets = Array.from(
            root.current?.querySelectorAll<HTMLElement>(surfaces) || []
          )
            .filter(
              node =>
                !node.closest(".loading-view") &&
                node.getBoundingClientRect().height > 0 &&
                node.getBoundingClientRect().top < window.innerHeight
            )
            .filter(
              (node, _index, all) =>
                !all.some(parent => parent !== node && parent.contains(node))
            )
            .slice(0, 8);
          if (!targets.length) return false;
          gsap.fromTo(
            targets,
            { y: 8, opacity: 0.78 },
            {
              y: 0,
              opacity: 1,
              duration: 0.2,
              stagger: { amount: 0.08 },
              ease: "power2.out",
              clearProps: "transform,opacity",
              overwrite: "auto",
            }
          );
          return true;
        });
        if (!mediaContext.reveal() && root.current) {
          observer = new MutationObserver(() => {
            if (mediaContext.reveal()) observer?.disconnect();
          });
          observer.observe(root.current, { childList: true, subtree: true });
        }
        return () => observer?.disconnect();
      });
      return () => media.revert();
    },
    { scope: root, dependencies: [pathname], revertOnUpdate: true }
  );
  return (
    <div
      ref={root}
      className={`motion-surface ${className}`}
      data-motion-surface
    >
      {children}
    </div>
  );
}
