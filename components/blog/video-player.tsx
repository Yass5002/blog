"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  MediaControlBar,
  MediaController,
  MediaFullscreenButton,
  MediaLoadingIndicator,
  MediaMuteButton,
  MediaPlayButton,
  MediaTimeDisplay,
  MediaTimeRange,
  MediaVolumeRange
} from "media-chrome/react";

interface VideoPlayerProps {
  src: string;
}

const PLAYER_THEME: CSSProperties & Record<string, string> = {
  "--media-background-color": "#090b10",
  "--media-control-background": "rgba(9, 11, 16, 0.78)",
  "--media-control-hover-background": "rgba(255, 255, 255, 0.14)",
  "--media-primary-color": "#f9fafb",
  "--media-secondary-color": "#9ca3af",
  "--media-range-track-background": "rgba(255, 255, 255, 0.25)",
  "--media-range-bar-color": "#3b82f6",
  "--media-font-family": "var(--font-inter), system-ui, sans-serif"
};

export default function VideoPlayer({ src }: VideoPlayerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-lg border border-gray-200 bg-[#090b10] dark:border-gray-800" />
    );
  }

  return (
    <MediaController
      autohide="2"
      style={PLAYER_THEME}
      className="block aspect-video w-full overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800"
    >
      <video
        slot="media"
        src={src}
        playsInline
        preload="metadata"
        className="block h-full w-full object-contain"
      />

      <MediaLoadingIndicator slot="centered-chrome" noAutohide />

      <MediaControlBar className="w-full px-1">
        <MediaPlayButton />
        <MediaTimeRange />
        <MediaTimeDisplay showDuration />
        <MediaMuteButton />
        <MediaVolumeRange />
        <MediaFullscreenButton />
      </MediaControlBar>
    </MediaController>
  );
}
