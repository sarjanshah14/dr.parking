// Tiny command bus so HUD buttons and hotkeys can talk to the active scene.
export const cmd = { toggleGear: () => {}, cycleCam: () => {}, restart: () => {} }
export const setCmd = obj => Object.assign(cmd, obj)
export const CAMS = { park: ['angled', 'chase', 'top', 'orbit'], race: ['chase', 'angled', 'top'] }
export const CAM_NAMES = { angled: 'Angled', chase: 'Chase', top: 'Top-down', orbit: 'Orbit' }
