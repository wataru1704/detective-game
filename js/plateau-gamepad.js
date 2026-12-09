const bindings={jump:0,crouch:1,interact:2,prone:3,aim:6,fire:7,sprint:10};

function readStick(axes,offset,output) {
  const x=axes[offset] ?? 0;
  const y=axes[offset+1] ?? 0;
  const length=Math.hypot(x,y);
  const deadZone=.17;
  if (length<=deadZone) return output.set(0,0);
  const response=(Math.min(length,1)-deadZone)/(1-deadZone);
  return output.set(x*response/length,y*response/length);
}

export function createGamepadInput(move,look) {
  let index=null;
  let previous={};
  const state={connected:false,buttons:{},pressed:{}};

  function read(enabled) {
    let pad;
    try {
      const pads=Array.from(navigator.getGamepads?.() ?? []);
      const standard=device=>device?.connected && device.mapping==="standard";
      pad=pads.find(device=>standard(device) && device.index===index) ?? pads.find(standard);
    } catch {
      // An embedded page can be denied gamepad access by its browser policy.
    }
    if (index!==(pad?.index ?? null)) previous={};
    index=pad?.index ?? null;
    state.connected=Boolean(pad);
    if (!pad || !enabled) {
      move.set(0,0);
      look.set(0,0);
    } else {
      readStick(pad.axes,0,move);
      readStick(pad.axes,2,look);
    }
    for (const [name,slot] of Object.entries(bindings)) {
      const button=pad?.buttons[slot];
      const down=Boolean(button?.pressed || button?.value>.35);
      state.buttons[name]=enabled && down;
      state.pressed[name]=enabled && down && !previous[name];
      previous[name]=down;
    }
    return state;
  }
  return {read};
}
