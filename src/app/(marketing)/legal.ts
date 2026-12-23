/** Who stands behind Still Need. Set these in the host's environment; nothing is shown for a value that isn't set. */
export const LEGAL = {
  name: process.env.LEGAL_NAME ?? "Still Need",
  email: process.env.SUPPORT_EMAIL ?? null,
  /** The founder's name as it should appear publicly, e.g. "Robert Smith". */
  founder: process.env.FOUNDER_NAME ?? null,
  /** City and state, e.g. "Sacramento, California". */
  city: process.env.LEGAL_CITY ?? null,
  updated: "December 22, 2026",
};
