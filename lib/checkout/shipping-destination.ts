export const IDS_SHIPPING_REGION_MESSAGE =
  "Online shipping is limited to the contiguous 48 U.S. states. Contact IDS for other destinations, including international inquiries.";

const CONTIGUOUS_STATE_CODES_AND_NAMES = new Map(
  [
    "AL|Alabama", "AZ|Arizona", "AR|Arkansas", "CA|California", "CO|Colorado",
    "CT|Connecticut", "DE|Delaware", "FL|Florida", "GA|Georgia", "ID|Idaho",
    "IL|Illinois", "IN|Indiana", "IA|Iowa", "KS|Kansas", "KY|Kentucky",
    "LA|Louisiana", "ME|Maine", "MD|Maryland", "MA|Massachusetts", "MI|Michigan",
    "MN|Minnesota", "MS|Mississippi", "MO|Missouri", "MT|Montana", "NE|Nebraska",
    "NV|Nevada", "NH|New Hampshire", "NJ|New Jersey", "NM|New Mexico", "NY|New York",
    "NC|North Carolina", "ND|North Dakota", "OH|Ohio", "OK|Oklahoma", "OR|Oregon",
    "PA|Pennsylvania", "RI|Rhode Island", "SC|South Carolina", "SD|South Dakota",
    "TN|Tennessee", "TX|Texas", "UT|Utah", "VT|Vermont", "VA|Virginia",
    "WA|Washington", "WV|West Virginia", "WI|Wisconsin", "WY|Wyoming",
    ].flatMap((row): [string, string][] => {
    const [code, name] = row.toUpperCase().split("|");
    return [[code, code], [name, code]];
  })
);

export function contiguousUsShippingStateCode(state: string): string | undefined {
  return CONTIGUOUS_STATE_CODES_AND_NAMES.get(state.trim().toUpperCase());
}

export function isContiguousUsShippingState(state: string): boolean {
  return Boolean(contiguousUsShippingStateCode(state));
}

