import { cx } from "@/utils/all";

export default function Label(props) {
  const color = {
    green: "text-emerald-700 dark:text-emerald-400",
    blue: "text-blue-600 dark:text-blue-400",
    orange: "text-orange-700 dark:text-orange-400",
    purple: "text-purple-600 dark:text-purple-400",
    pink: "text-pink-600 dark:text-pink-400",
    red: "text-red-600 dark:text-red-400"
  };
  const bgcolor = {
    green: "bg-emerald-50",
    blue: "bg-blue-50",
    orange: "bg-orange-50",
    purple: "bg-purple-50",
    pink: "bg-pink-50",
    red: "bg-red-50"
  };
  const margin = props.nomargin;

  if (props.pill) {
    return (
      <div
        className={cx(
          "inline-flex items-center justify-center font-semibold px-2.5 h-6 text-xs bg-blue-50 text-blue-500 rounded-full shrink-0 dark:bg-gray-800 dark:text-gray-300",
          !margin && "mt-5"
        )}>
        {props.children}
      </div>
    );
  }

  return (
    <span
      className={cx(
        "inline-block text-xs font-medium tracking-wider uppercase ",
        !margin && " mt-5",
        color[props.color] ?? color["pink"]
      )}>
      {props.children}
    </span>
  );
}
