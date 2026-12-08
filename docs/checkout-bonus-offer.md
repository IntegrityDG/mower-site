# IDS checkout offers
Sales & Specials → Checkout Offers has independent switches for the discount and for the bonus campaign. Both default off. The discount amount defaults to $125 and can be adjusted in Admin. The bonus requires a supported campaign; currently IDS coat and IDS merch package. The optional 40-character campaign description must accurately describe the selected campaign. The checkout choice displays only Free Bonus Offer, with no subtitle. Fulfillment remains manual.

On Review and Pay, eligible Yarbo and Lymow machines and bundles show only the enabled, applicable choices. When both are shown, they are mutually exclusive. The discount is for regular-priced equipment, not an active manufacturer or catalog sale. Card and ACH use the same equipment subtotal, with any eligible checkout offer applied to the machine and not to support. Accessories, module-only orders, priced quotes and Demo Party credits do not combine with the checkout offer.

The selected offer is in the order snapshot and IDS confirmation. The owner email says Free Bonus Offer selected. No new information form, stock tracking, or automatic shipping. Saved settings only affect new purchases; stale checkout settings are rejected rather than silently changing a buyer's selection. Production does not need any new environment variables. DB reads fail closed if the settings cannot be read.

A safe release checks the protected Admin route, both default switches off, no public options while off, and uses isolated test Stripe credentials for an enabled test purchase before running a campaign.
