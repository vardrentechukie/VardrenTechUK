"use client";
import * as React from "react";

/**
 * Which kind of device is this? A phone (or a narrow window) gets the mobile app; anything wider gets the desktop workspace.
 * Decided from the screen, never from a menu, and it follows the window if it is resized or the device is rotated.
 */
export type Device = "phone" | "desktop";
const QUERY = "(max-width: 767px)";

export function deviceNow(): Device {
  if (typeof window === "undefined") return "desktop";
  if (window.matchMedia(QUERY).matches) return "phone";
  // A phone held sideways is still a phone: touch screen with a short side under 600 CSS pixels.
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  return coarse && Math.min(window.screen.width, window.screen.height) < 600 ? "phone" : "desktop";
}

function subscribe(onChange: () => void) {
  const queries = [window.matchMedia(QUERY), window.matchMedia("(pointer: coarse)")];
  queries.forEach((query) => query.addEventListener("change", onChange));
  window.addEventListener("orientationchange", onChange);
  window.addEventListener("resize", onChange);
  return () => { queries.forEach((query) => query.removeEventListener("change", onChange)); window.removeEventListener("orientationchange", onChange); window.removeEventListener("resize", onChange); };
}

export function useDevice(): Device {
  return React.useSyncExternalStore(subscribe, deviceNow, () => "desktop");
}
