# Build Your System: catalog layout

Use compact rows for catalog-driven purchase choices. A new catalog record does not need any layout or brand switch.

- Machines and packages: use `BuilderCatalogRow` without a product image. Show verified MSRP when available and the existing effective IDS price or active sale price. Keep sale art, sale notes and package details below the row. Yarbo's dual-Core package selector uses the same price-column convention with separate Y40/Y40P values.
- Accessories, parts and options: use `BuilderCatalogRow` with the saved photo as a thumbnail, on both machine add-ons and standalone accessory selection. Keep descriptions expandable on phones and retain the applicable quantity or selection control.
- Use the catalog's existing price, availability, compatibility and identity fields. Do not infer a new sale, make up MSRP, expose MSRP on Pandag or quote-only products, or modify fulfillment and checkout eligibility to make a row appear.
- Brand navigation, galleries, checkout summaries, and review photos are separate from the selection rows.

- LYMOW is a two-card model selector: each configuration card owns the mower-only and Enhanced Discharge choices. Use the existing exact bundle ID for Enhanced Discharge. The inline price difference is derived from the published configuration totals, not a new charge or a separate cart item.
