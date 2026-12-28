import { useParams, useSearchParams } from 'react-router-dom';
import { RoomExplorer } from '@/components/room/RoomExplorer';

export default function RoomExplorerPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  return <RoomExplorer slug={slug} itemId={params.get('item')} />;
}
