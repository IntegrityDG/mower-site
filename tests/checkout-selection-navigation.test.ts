import assert from "node:assert/strict";
import test from "node:test";
import { advanceCheckoutStage, configurationFocusStops, focusCheckoutChoice } from "../lib/checkout/selection-navigation";

test("advance is idempotent for repeated clicks and never skips payment review", () => {
  assert.equal(advanceCheckoutStage(0, 0, 8, false), 1);
  assert.equal(advanceCheckoutStage(1, 0, 8, false), 1);
  assert.equal(advanceCheckoutStage(4, 4, 8, false), 5);
  assert.equal(advanceCheckoutStage(4, 4, 8, true), 6); // accessory-only path skips inapplicable services
  assert.equal(advanceCheckoutStage(7, 7, 8, false), 7);
});

test("a package goes to a Core choice before optional extras when a Core is offered", () => {
  assert.deepEqual(configurationFocusStops("complete-packages"), ["complete-packages"]);
  assert.deepEqual(configurationFocusStops("complete-core"), ["complete-core", "yarbo-accessories", "continue"]);
  assert.deepEqual(configurationFocusStops("individual-equipment"), ["individual-equipment"]);
});

test("standard and future products preserve intervening package and add-on choices", () => {
  assert.deepEqual(configurationFocusStops("standard-packages"), ["standard-packages", "equipment-extras", "yarbo-accessories", "continue"]);
  assert.deepEqual(configurationFocusStops("standard-variant"), ["standard-variant"]);
  assert.deepEqual(configurationFocusStops({ afterGroup: "color" }), ["ungrouped-extras", "yarbo-accessories", "continue"]);
});

test("focus moves to the next heading without activating it", () => {
  const calls: unknown[] = [];
  const heading = {
    matches: () => false, tabIndex: 0,
    classList: { add: (value: string) => calls.push(value) },
    focus: (value: object) => calls.push(value),
    scrollIntoView: (value: object) => calls.push(value),
  };
  focusCheckoutChoice(heading as unknown as HTMLElement);
  assert.equal(heading.tabIndex, -1);
  assert.deepEqual(calls, ["scroll-mt-28", { preventScroll: true }, { block: "start", behavior: "instant" }]);
});
