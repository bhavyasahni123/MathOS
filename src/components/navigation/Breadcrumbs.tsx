import Link from "next/link";
export function Breadcrumbs({
  items,
}: {
  items: { title: string; href?: string }[];
}) {
  return (
    <nav className="breadcrumbs type-breadcrumb" aria-label="Breadcrumb">
      <Link href="/">HOME</Link>
      {items.map((item, i) => (
        <span key={i}>
          <span aria-hidden="true"> / </span>
          {item.href ? (
            <Link href={item.href}>{item.title}</Link>
          ) : (
            <span aria-current="page">{item.title}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
