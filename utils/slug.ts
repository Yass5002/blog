export function slugify(text: string): string {
  if (!text || typeof text !== "string") return "";

  const charMap: Record<string, string> = {
    ł: "l",
    Ł: "l",
    đ: "d",
    Đ: "d",
    ß: "ss",
    ø: "o",
    Ø: "o",
    æ: "ae",
    Æ: "ae"
  };

  return text
    .split("")
    .map(char => charMap[char] || char)
    .join("")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
