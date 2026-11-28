import { cx } from "@/utils/all";

export default function Container(props) {
  const { large, alt, className, children, ...rest } = props;
  return (
    <div
      className={cx(
        "container px-8 mx-auto xl:px-5",
        large ? " max-w-screen-xl" : " max-w-6xl",
        !alt && "py-5 lg:py-8",
        className
      )}
      {...rest}>
      {children}
    </div>
  );
}
