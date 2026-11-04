import type { ElementType, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
export function Typography({
  as: Tag = "p",
  role = "body",
  children,
  className = "",
}: {
  as?: ElementType;
  role?:
    | "hero"
    | "page-title"
    | "section-heading"
    | "subheading"
    | "list-title"
    | "subtitle"
    | "body"
    | "small"
    | "button"
    | "breadcrumb"
    | "label"
    | "code";
  children: ReactNode;
  className?: string;
}) {
  return <Tag className={`type-${role} ${className}`}>{children}</Tag>;
}
export function GridBackground({
  children,
  dark = false,
  className = "",
  id,
}: {
  children: ReactNode;
  dark?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`grid-surface ${dark ? "dark-grid" : "light-grid"} ${className}`}
    >
      {children}
    </section>
  );
}
export function BrutalistButton({
  children,
  onClick,
  className = "",
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      className={`brutalist-button type-button ${className}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function SegmentedCTA({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="segmented-cta type-button">
      <span>ENTER THE KNOWLEDGE ARCHIVE</span>
      <span>
        EXPLORE <ArrowUpRight size={20} />
      </span>
    </button>
  );
}
export function SectionLabel({ children }: { children: ReactNode }) {
  return <span className="type-label section-label">{children}</span>;
}
export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <Typography as="h2" role="section-heading">
      {children}
    </Typography>
  );
}
export function StatusIndicator() {
  return (
    <span className="status type-label">
      <i /> SYSTEM_ONLINE
    </span>
  );
}
