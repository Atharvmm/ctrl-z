export const pad = {
  x: 0,
  y: 0,
  run: false,
  interact: false,
};

export function consumeInteract() {
  const pressed = pad.interact;
  pad.interact = false;
  return pressed;
}
