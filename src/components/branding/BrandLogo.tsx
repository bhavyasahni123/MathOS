import Image from "next/image";
import Link from "next/link";
export function BrandLogo() {
  return (
    <Link href="/" className="brand-ribbon" aria-label="MATH/OS home">
      <Image
        src="/branding/math-os-dark.png"
        alt="MATH/OS"
        width={1536}
        height={1024}
        priority
        sizes="156px"
      />
    </Link>
  );
}
