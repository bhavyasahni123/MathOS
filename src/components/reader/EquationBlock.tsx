import type { ReactNode } from "react";
export function EquationBlock({
  children,
  caption,
}: {
  children: ReactNode;
  caption: string;
}) {
  return (
    <figure className="equation">
      {children}
      <figcaption className="type-label">{caption}</figcaption>
    </figure>
  );
}
