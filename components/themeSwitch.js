"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { SunIcon } from "@heroicons/react/24/outline";

const ThemeSwitch = () => {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div data-nosnippet className="inline-flex items-center">
      <SunIcon className="w-4 h-4 mr-2" aria-hidden="true" />
      <select
        name="themeSwitch"
        aria-label="Select theme"
        value={mounted ? theme || "system" : "system"}
        onChange={e => setTheme(e.target.value)}>
        <option value="system">System</option>
        <option value="dark">Dark</option>
        <option value="light">Light</option>
      </select>
    </div>
  );
};

export default ThemeSwitch;
