import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import MultiItemCheckoutHelp from "../components/customer-paths/purchase/MultiItemCheckoutHelp";

test("multi-select shows instructions and a nearby Continue, gated by the existing build checks", () => {
  const onContinue = () => assert.fail("Rendering must not continue without a click");
  const ready = renderToStaticMarkup(<MultiItemCheckoutHelp onContinue={onContinue} canContinue />);
  assert.match(ready, /Select all you want, then click Continue\./);
  assert.match(ready, /type="button"/);
  assert.doesNotMatch(ready, / disabled=""/);
  assert.match(renderToStaticMarkup(<MultiItemCheckoutHelp onContinue={onContinue} canContinue={false} />), / disabled=""/);
});
