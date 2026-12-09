import { useParams } from 'react-router-dom';
import { END_USERS_PATH } from '../../lib/app-paths';
import { TimelineView } from './timeline-view';

export function EndUserPage() {
  const { identifier = '' } = useParams();
  return <TimelineView kind="end-user" identifier={identifier} title="End user" backTo={{ href: END_USERS_PATH, label: 'End users' }} />;
}
