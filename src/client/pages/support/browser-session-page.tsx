import { useParams } from 'react-router-dom';
import { END_USERS_PATH } from '../../lib/app-paths';
import { SessionReplay } from '../../components/browser/session-replay';
import { TimelineView } from './timeline-view';

export function BrowserSessionPage() {
  const { sessionId = '' } = useParams();
  return (
    <TimelineView kind="browser-session" identifier={sessionId} title="Browser session" backTo={{ href: END_USERS_PATH, label: 'End users' }}>
      <SessionReplay sessionId={sessionId} />
    </TimelineView>
  );
}
