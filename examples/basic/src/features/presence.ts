import { $presence, PresenceStatus, VERSION } from 'purplet';
import { ActivityType } from 'purplet/types';

export default $presence({
  status: PresenceStatus.Online,
  activities: [
    {
      name: `Purplet v${VERSION}`,
      type: ActivityType.Playing,
    },
  ],
});
