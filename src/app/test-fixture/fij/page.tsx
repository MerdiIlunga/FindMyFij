import { notFound } from 'next/navigation';
import { FijTestClient } from './FijTestClient';

export const dynamic = 'force-dynamic';

export default function FijTestPage() {
  if (process.env.FIJ_TEST_FIXTURE !== '1' || process.env.NODE_ENV !== 'development') notFound();
  return <FijTestClient />;
}
