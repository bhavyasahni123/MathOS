import type { DetailedHTMLProps, HTMLAttributes } from "react";

type MathMLProps = DetailedHTMLProps<
  HTMLAttributes<MathMLElement>,
  MathMLElement
>;

// React renders native MathML, but its DOM types do not currently include these tags.
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      math: MathMLProps & { display?: "block" | "inline" };
      mrow: MathMLProps;
      mi: MathMLProps;
      mo: MathMLProps;
      mn: MathMLProps;
      mfrac: MathMLProps;
      msub: MathMLProps;
      munderover: MathMLProps;
    }
  }
}
