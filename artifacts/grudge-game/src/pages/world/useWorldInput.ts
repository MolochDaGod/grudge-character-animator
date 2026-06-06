import { useEffect } from "react";
import { moveInput, requestAttack } from "./worldStore";

// Keyboard driver: WASD / arrow keys -> movement intent, Shift -> sprint, Space
// -> attack. Writes directly to the mutable worldStore singletons (no React
// re-render). On-screen HUD buttons cover the same intents for touch/no-keyboard
// use; mouse-look + wheel-zoom are handled in CameraRig (needs the GL canvas).
//
// NOTE: this owns its own window keydown/up listeners scoped to the world route.
// Per the project's global-hotkey convention, it deliberately avoids the Digit /
// Numpad 1-9 range (reserved elsewhere for emotes).
export function useWorldInput(): void {
  useEffect(() => {
    const setFromCode = (code: string, down: boolean): boolean => {
      switch (code) {
        case "KeyW":
        case "ArrowUp":
          moveInput.fwd = down;
          return true;
        case "KeyS":
        case "ArrowDown":
          moveInput.back = down;
          return true;
        case "KeyA":
        case "ArrowLeft":
          moveInput.left = down;
          return true;
        case "KeyD":
        case "ArrowRight":
          moveInput.right = down;
          return true;
        case "ShiftLeft":
        case "ShiftRight":
          moveInput.sprint = down;
          return true;
        default:
          return false;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space") {
        requestAttack();
        e.preventDefault();
        return;
      }
      if (setFromCode(e.code, true)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (setFromCode(e.code, false)) e.preventDefault();
    };
    const onBlur = () => {
      moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = moveInput.sprint = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
