import Link from "next/link";
import Label from "@/components/ui/label";

export default function CategoryLabel({
  categories,
  nomargin = false,
  pill = true
}) {
  const validCategories = (categories || []).filter(Boolean);
  if (!validCategories.length) return null;

  return (
    <div className="flex gap-3">
      {validCategories.map((category, index) => {
        const slug = category?.slug?.current;
        const label = (
          <Label nomargin={nomargin} color={category.color} pill={pill}>
            {category.title}
          </Label>
        );
        return slug ? (
          <Link
            href={`/category/${slug}`}
            key={category._id || slug || index}>
            {label}
          </Link>
        ) : (
          <span key={category._id || index}>{label}</span>
        );
      })}
    </div>
  );
}
