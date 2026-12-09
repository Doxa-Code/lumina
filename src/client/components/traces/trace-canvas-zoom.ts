export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
const STEP = 0.25;

interface Size {
  width: number;
  height: number;
}

const clamp = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

export const zoomIn = (zoom: number) => clamp(zoom + STEP);

export const zoomOut = (zoom: number) => clamp(zoom - STEP);

/** The zoom that shows the whole graph inside the view, never larger than its real size. */
export function fitZoom(content: Size, view: Size): number {
  if (!content.width || !content.height || !view.width || !view.height) return 1;
  return clamp(Math.min(1, view.width / content.width, view.height / content.height));
}
