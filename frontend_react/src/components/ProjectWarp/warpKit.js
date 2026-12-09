// Renderer and palette helpers for the project-opening warp transition.
import { AdditiveBlending, Color, NormalBlending, WebGLRenderer } from "three";

/** Phones get lighter scenes: fewer nodes, lower resolution, lower fps. */
export const isCompact = () => window.innerWidth < 700;

/**
 * Creates a transparent renderer inside `host`. Resolution is capped (1.5x
 * desktop, 1.25x phones) because these are background visuals, not detail.
 * Returns null when WebGL is unavailable so callers can bail out quietly.
 */
export function createRenderer(host, compact) {
  let renderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
  } catch {
    return null;
  }
  const pixelRatio = Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  // One canvas per host: drop any left behind by an earlier instance (e.g. a
  // hot reload in development) so two can never stack up and overflow.
  host.querySelectorAll("canvas").forEach((old) => old.remove());
  host.appendChild(renderer.domElement);
  return { renderer, pixelRatio };
}

/**
 * Both themes draw in the site's accent so the effect reads as one design:
 * the light purple with additive glow in dark mode, the deeper indigo with a
 * soft normal-blended glow in light mode (near-black dots looked like dust).
 */
export function readPalette() {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const dark = root.getAttribute("data-theme") === "dark";
  const tone =
    styles.getPropertyValue("--secondary-color").trim() ||
    (dark ? "#8b93ff" : "#313bac");
  return {
    dark,
    color: new Color(tone),
    blending: dark ? AdditiveBlending : NormalBlending,
  };
}
