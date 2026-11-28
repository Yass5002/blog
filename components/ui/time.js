import { parseISO, format } from "date-fns";
import { cx } from "@/utils/all";

export default function DateTime({ date, className }) {
  if (!date) return null;
  return (
    <time className={cx(className && className)} dateTime={date}>
      {format(parseISO(date), "MMMM d, yyyy")}
    </time>
  );
}
