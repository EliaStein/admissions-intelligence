// Where the app sends students who want one-on-one help ("book a call").
export const ADVISING_PARTNER_NAME = 'Great Expectations Advising';

const ADVISING_CALL_BASE_URL = 'https://calendly.com/eli-greatexpectationsadvising/consultation';

export type AdvisingCallPlacement = 'profile' | 'duplicate-submission';

/**
 * The booking link, tagged with where in the app it was clicked so bookings
 * can be traced back to this app (Calendly records the utm values on the
 * booking). No user data goes in the link.
 */
export function advisingCallUrl(placement: AdvisingCallPlacement): string {
  const params = new URLSearchParams({
    utm_source: 'admissions-intelligence',
    utm_medium: 'app',
    utm_content: placement,
  });
  return `${ADVISING_CALL_BASE_URL}?${params.toString()}`;
}
