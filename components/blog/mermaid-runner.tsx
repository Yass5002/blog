"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { usePathname } from "next/navigation";

export default function MermaidRunner() {
  const { resolvedTheme } = useTheme();
  const pathname = usePathname();

  useEffect(() => {
    let isMounted = true;

    async function runMermaid() {
      const elements = document.querySelectorAll<HTMLElement>("pre.mermaid");
      if (!elements.length) return;

      try {
        const mermaid = (await import("mermaid")).default;
        if (!isMounted) return;

        const isDark =
          resolvedTheme === "dark" ||
          document.documentElement.classList.contains("dark");

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          look: "classic",
          theme: isDark ? "dark" : "default",
          fontFamily: "var(--font-inter), system-ui, -apple-system, sans-serif",
          fontSize: 13,
          flowchart: {
            useMaxWidth: true,
            htmlLabels: false,
            curve: "basis",
            padding: 15
          },
          themeVariables: isDark
            ? {
                darkMode: true,
                background: "transparent",
                mainBkg: "#161b22",
                nodeBorder: "#30363d",
                nodeTextColor: "#e6edf3",
                lineColor: "#8b949e",
                primaryColor: "#161b22",
                primaryTextColor: "#e6edf3",
                primaryBorderColor: "#30363d",
                secondaryColor: "#0d1117",
                tertiaryColor: "#161b22",
                clusterBkg: "#0d1117",
                clusterBorder: "#30363d",
                titleColor: "#e6edf3",
                edgeLabelBackground: "#161b22"
              }
            : {
                darkMode: false,
                background: "transparent",
                mainBkg: "#ffffff",
                nodeBorder: "#d0d7de",
                nodeTextColor: "#1f2328",
                lineColor: "#656d76",
                primaryColor: "#ffffff",
                primaryTextColor: "#1f2328",
                primaryBorderColor: "#d0d7de",
                secondaryColor: "#f6f8fa",
                tertiaryColor: "#ffffff",
                clusterBkg: "#f6f8fa",
                clusterBorder: "#d0d7de",
                titleColor: "#1f2328",
                edgeLabelBackground: "#ffffff"
              }
        });

        // Restore original source code for elements already processed in a different theme
        elements.forEach(el => {
          const rawCode = el.getAttribute("data-code");
          if (rawCode && el.getAttribute("data-processed")) {
            el.removeAttribute("data-processed");
            el.textContent = rawCode;
          }
        });

        await mermaid.run({
          querySelector: "pre.mermaid"
        });
      } catch (err) {
        console.warn("Mermaid execution error:", err);
      }
    }

    runMermaid();

    return () => {
      isMounted = false;
    };
  }, [resolvedTheme, pathname]);

  return null;
}
