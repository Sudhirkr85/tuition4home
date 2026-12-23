import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Find & Chat with Verified Tutors | TuitionForHome',
  description: 'Connect directly with verified home tutors near you on TuitionForHome.',
};

export default function RequestTutorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
