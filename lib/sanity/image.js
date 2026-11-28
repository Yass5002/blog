import createImageUrlBuilder from "@sanity/image-url";
import { dataset, projectId } from "@/lib/sanity/config";

const imageBuilder = projectId
  ? createImageUrlBuilder({ projectId, dataset })
  : null;

export const urlForImage = source => {
  if (!imageBuilder || !source || !source.asset) return null;
  const dimensions = source?.asset?._ref?.split("-")[2];
  if (!dimensions) return null;

  const [width, height] = dimensions
    .split("x")
    .map(num => parseInt(num, 10));

  const url = imageBuilder
    .image(source)
    .auto("format")
    .width(Math.min(width, 2000))
    .url();

  return {
    src: url,
    width: width,
    height: height
  };
};
