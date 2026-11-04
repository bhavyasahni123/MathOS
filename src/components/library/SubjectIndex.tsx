import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export function SubjectIndex({
  items,
}: {
  items: { id: string; title: string; description: string; href: string }[];
}) {
  return (
    <div className="subject-index">
      {items.map((item, i) => (
        <Link key={item.id} href={item.href} className="index-row">
          <span className="subject-number type-label">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            <h2 className="type-list-title">{item.title}</h2>
            <p className="type-small">{item.description}</p>
          </div>
          <ArrowUpRight size={22} />
        </Link>
      ))}
    </div>
  );
}
