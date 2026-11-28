"use client";

import { Fragment } from "react";
import { Menu, Transition, Disclosure } from "@headlessui/react";
import Container from "@/components/container";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { urlForImage } from "@/lib/sanity/image";
import cx from "clsx";
import { ChevronDownIcon } from "@heroicons/react/24/solid";
import SearchInput from "./ui/search";
import Logo from "@/components/logo";

export default function NavbarAlt(props) {
  const pathname = usePathname();

  const menu = [
    {
      label: "Posts",
      href: "/"
    },
    {
      label: "About",
      href: "/about"
    }
  ];

  const siteTitle = props.title || "Yassine El Ouazzani";
  const logoProps = props.logo ? urlForImage(props.logo) : null;
  const logoAltProps = props.logo
    ? urlForImage(props.logoalt || props.logo)
    : null;

  const isItemActive = (href) => {
    if (!href || !pathname) return false;
    if (href === "/") {
      return pathname === "/" || pathname.startsWith("/post/") || pathname.startsWith("/category/");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200/80 bg-white/85 backdrop-blur-md dark:border-gray-800/80 dark:bg-black/85">
      {props.banner}
      <Container alt>
        <nav className="py-3">
          <Disclosure>
          {({ open }) => (
            <>
              <div data-nosnippet className="flex flex-wrap justify-between md:gap-10 lg:flex-nowrap">
                <div className="flex w-full items-center justify-between lg:w-auto">
                  {logoProps ? (
                    <>
                      <Link href="/" className="w-28 dark:hidden">
                        <Image
                          {...logoProps}
                          alt={siteTitle}
                          priority={true}
                          sizes="(max-width: 640px) 100vw, 200px"
                        />
                      </Link>
                      {logoAltProps && (
                        <Link href="/" className="hidden w-28 dark:block">
                          <Image
                            {...logoAltProps}
                            alt={siteTitle}
                            sizes="(max-width: 640px) 100vw, 200px"
                          />
                        </Link>
                      )}
                    </>
                  ) : (
                    <Link href="/" className="logo">
                      <Logo />
                    </Link>
                  )}
                  <Disclosure.Button
                    aria-label="Toggle Menu"
                    className="ml-auto rounded-md px-2 py-1 text-gray-500 focus:text-blue-500 focus:outline-none dark:text-gray-300 lg:hidden">
                    <svg
                      className="h-6 w-6 fill-current"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24">
                      {open && (
                        <path
                          fillRule="evenodd"
                          clipRule="evenodd"
                          d="M18.278 16.864a1 1 0 0 1-1.414 1.414l-4.829-4.828-4.828 4.828a1 1 0 0 1-1.414-1.414l4.828-4.829-4.828-4.828a1 1 0 0 1 1.414-1.414l4.829 4.828 4.828-4.828a1 1 0 1 1 1.414 1.414l-4.828 4.829 4.828 4.828z"
                        />
                      )}
                      {!open && (
                        <path
                          fillRule="evenodd"
                          d="M4 5h16a1 1 0 0 1 0 2H4a1 1 0 1 1 0-2zm0 6h16a1 1 0 0 1 0 2H4a1 1 0 0 1 0-2zm0 6h16a1 1 0 0 1 0 2H4a1 1 0 0 1 0-2z"
                        />
                      )}
                    </svg>
                  </Disclosure.Button>
                </div>
                <div className="flex items-center gap-3">
                  <div className="hidden w-full flex-col items-center lg:flex lg:w-auto lg:flex-row">
                    {menu.map((item, index) => {
                      const active = isItemActive(item.href);
                      return (
                        <Fragment key={`${item.label}${index}`}>
                          {item.children && item.children.length > 0 ? (
                            <DropdownMenu
                              menu={item}
                              items={item.children}
                              mobile={props.mobile}
                            />
                          ) : (
                            <Link
                              href={item.href}
                              aria-current={active ? "page" : undefined}
                              className={cx(
                                "rounded-full px-5 py-2 text-sm font-medium outline-none ring-blue-100 transition-colors focus-visible:text-blue-500 focus-visible:ring-2",
                                active
                                  ? "text-gray-900 dark:text-white"
                                  : "text-gray-500 hover:text-blue-500 dark:text-gray-400 dark:hover:text-blue-400"
                              )}
                              target={item.external ? "_blank" : ""}
                              rel={item.external ? "noopener" : ""}>
                              {item.label}
                            </Link>
                          )}
                        </Fragment>
                      );
                    })}
                  </div>
                  <div className="hidden lg:block">
                    <form action="/search" method="GET">
                      <SearchInput placeholder="Search posts..." />
                    </form>
                  </div>
                </div>
              </div>
              <Disclosure.Panel>
                <div className="order-2 -ml-5 mt-3 pb-4 max-h-[calc(100dvh-4.5rem)] overflow-y-auto flex w-full flex-col items-start justify-start lg:hidden">
                  {menu.map((item, index) => {
                    const active = isItemActive(item.href);
                    return (
                      <Fragment key={`${item.label}${index}`}>
                        {item.children && item.children.length > 0 ? (
                          <DropdownMenu
                            menu={item}
                            items={item.children}
                            mobile={true}
                          />
                        ) : (
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={cx(
                              "rounded-full px-5 py-2 text-sm font-medium outline-none ring-blue-100 transition-colors focus-visible:text-blue-500 focus-visible:ring-2",
                              active
                                ? "text-gray-900 dark:text-white"
                                : "text-gray-500 hover:text-blue-500 dark:text-gray-400 dark:hover:text-blue-400"
                            )}
                            target={item.external ? "_blank" : ""}
                            rel={item.external ? "noopener" : ""}>
                            {item.label}
                          </Link>
                        )}
                      </Fragment>
                    );
                  })}
                  <div className="mt-2 w-full px-5">
                    <form action="/search" method="GET">
                      <SearchInput placeholder="Search posts..." />
                    </form>
                  </div>
                </div>
              </Disclosure.Panel>
            </>
          )}
        </Disclosure>
      </nav>
    </Container>
  </header>
  );
}

const DropdownMenu = ({ menu, items, mobile }) => {
  const pathname = usePathname();
  const hasActiveChild = items?.some(
    item => item.path && (item.path === "/" ? pathname === "/" : pathname === item.path || pathname.startsWith(`${item.path}/`))
  );

  return (
    <Menu as="div" className="relative text-left">
      {({ open }) => (
        <>
          <Menu.Button
            className={cx(
              "flex items-center gap-x-1 rounded-full px-5 py-2 text-sm font-medium outline-none ring-blue-100 transition-all focus-visible:text-blue-500 focus-visible:ring-2",
              open || hasActiveChild
                ? "text-gray-900 dark:text-white"
                : "text-gray-500 dark:text-gray-400 hover:text-blue-500 dark:hover:text-blue-400",
              mobile ? "w-full px-4 py-2 text-sm" : "inline-block px-4 py-2 text-sm"
            )}>
            <span>{menu.label}</span>
            <ChevronDownIcon className="mt-0.5 h-4 w-4" />
          </Menu.Button>
          <Transition
            as={Fragment}
            enter="lg:transition lg:ease-out lg:duration-100"
            enterFrom="lg:transform lg:opacity-0 lg:scale-95"
            enterTo="lg:transform lg:opacity-100 lg:scale-100"
            leave="lg:transition lg:ease-in lg:duration-75"
            leaveFrom="lg:transform lg:opacity-100 lg:scale-100"
            leaveTo="lg:transform lg:opacity-0 lg:scale-95">
            <Menu.Items
              className={cx(
                "z-20 origin-top-left rounded-md focus:outline-none lg:absolute lg:left-0 lg:w-56",
                !mobile && "bg-white shadow-lg dark:bg-gray-800"
              )}>
              <div className={cx(!mobile && "py-3")}>
                {items.map((item, index) => {
                  const isChildActive = item.path && (item.path === "/" ? pathname === "/" : pathname === item.path || pathname.startsWith(`${item.path}/`));
                  return (
                    <Menu.Item as="div" key={index}>
                      {({ active }) => (
                        <Link
                          href={item?.path ? item.path : "#"}
                          aria-current={isChildActive ? "page" : undefined}
                          className={cx(
                            "flex items-center space-x-2 px-5 py-2 text-sm lg:space-x-4",
                            active || isChildActive
                              ? "text-gray-900 dark:text-white font-medium"
                              : "text-gray-600 hover:text-blue-500 focus:text-blue-500 dark:text-gray-300 dark:hover:text-blue-400"
                          )}>
                          <span>{item.title}</span>
                        </Link>
                      )}
                    </Menu.Item>
                  );
                })}
              </div>
            </Menu.Items>
          </Transition>
        </>
      )}
    </Menu>
  );
};
