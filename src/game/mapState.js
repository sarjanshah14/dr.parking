// Shared minimap state written by the active scene, read by the HUD minimap.
export const mapState = {
  bounds: { x0: -50, x1: 50, z0: -50, z1: 50 },
  version: 0,          // bump when static layer changes
  drawStatic: null,    // (ctx, X, Z, s) => void
  player: null,        // {x,z,h}
  others: [],          // [{x,z,h,hw,hd,color}]
  target: null,        // {x,z,h,w,l}
  path: [],            // [[x,z],...]
  follow: false        // center on player (racing) vs fit bounds (parking)
}
