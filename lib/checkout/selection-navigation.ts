/** Move focus without animating the page or triggering the next choice. */
export function focusCheckoutChoice(target: HTMLElement | null | undefined) {
  if (!target) return;
  if (!target.matches("button, a[href], input, select, textarea, [tabindex]")) target.tabIndex = -1;
  target.classList.add("scroll-mt-28");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start", behavior: "instant" });
}

export type ConfigurationDestination = "complete-packages" | "individual-equipment" | "complete-core" | "individual-core" | "equipment-extras" | "yarbo-accessories" | "standard-packages" | "standard-variant" | { afterGroup: string };

export function configurationFocusStops(destination: ConfigurationDestination): readonly string[] {
  if (typeof destination === "object") return ["ungrouped-extras", "yarbo-accessories", "continue"];
  if (destination === "standard-packages") return [destination, "equipment-extras", "yarbo-accessories", "continue"];
  if (destination === "standard-variant") return [destination];
  if (destination === "complete-core") return [destination, "yarbo-accessories", "continue"];
  if (destination === "individual-core") return [destination];
  if (destination === "equipment-extras") return [destination, "yarbo-accessories", "continue"];
  if (destination === "yarbo-accessories") return [destination, "continue"];
  return [destination];
}

/** Only the explicitly activated stage may advance; stale or repeated taps cannot skip stages. */
export function advanceCheckoutStage(
  current: number, from: number, stageCount: number, skipOptionalServices: boolean
) {
  return current === from ? Math.min(current + (skipOptionalServices ? 2 : 1), stageCount - 1) : current;
}
