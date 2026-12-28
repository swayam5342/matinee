export const SITE_NAME = "Matinee";
export const SITE_DESCRIPTION =
  "Keep track of movies and series: what to watch, what is on the go and what has been seen.";
/** Two-letter code deciding which streaming services are shown. Defaults to this computer's region. */
export const COUNTRY = (
  process.env.COUNTRY ||
  new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale).region ||
  "US"
).toUpperCase();
export const SITE_URL = process.env.SITE_URL ?? "http://localhost:3210";
