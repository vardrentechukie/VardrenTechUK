"use client";
import * as React from "react";

/**
 * Publishes the height of the app header as the CSS variable --app-header-h so panels, forms and dialogs
 * can open underneath it on a phone instead of covering it. Attach the returned ref to the header element.
 */
export function useAppHeader<T extends HTMLElement>() {
  const ref = React.useRef<T | null>(null);
  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--app-header-h", `${Math.ceil(node.getBoundingClientRect().bottom)}px`);
    publish();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(publish);
    observer?.observe(node);
    window.addEventListener("resize", publish);
    return () => { observer?.disconnect(); window.removeEventListener("resize", publish); root.style.removeProperty("--app-header-h"); };
  }, []);
  return ref;
}
