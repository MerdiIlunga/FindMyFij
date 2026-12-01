import { listFij } from '@/app/api/fij/fij-queries';
import { MapExplorer } from '@/components/MapExplorer';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const fijList = await listFij();

  return <MapExplorer initialFij={fijList} />;
}
