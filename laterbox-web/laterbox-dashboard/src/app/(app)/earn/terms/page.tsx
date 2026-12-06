import { redirect } from 'next/navigation';

const MARKETING_ORIGIN = (process.env.NEXT_PUBLIC_MARKETING_ORIGIN || 'https://laterbox.dev').replace(/\/$/, '');

// Keep the original authenticated path working while publishing one canonical
// version of Earn terms on the marketing site so eligibility and payout rules cannot diverge.
export default function EarnTermsRedirect() {
  redirect(`${MARKETING_ORIGIN}/earn-terms`);
}
