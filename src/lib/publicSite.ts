/**
 * Set at build time for the hosted site. It has many visitors and no accounts, so the server
 * keeps nothing for them, takes its model from the environment only and has no Settings screen.
 */
export const isPublicSite = (): boolean => process.env.NEXT_PUBLIC_KEEPUP_PUBLIC === "1";
