import type { APIGuildForumChannel } from 'purplet/types';
import { GuildChannelBase } from './base-guild';
import { createInstanceofGuard } from '../../utils/class';

/** UNDOCUMENTED. */
export class ForumChannel<
  Data extends APIGuildForumChannel = APIGuildForumChannel,
> extends GuildChannelBase<Data> {
  static is = createInstanceofGuard(ForumChannel);
}
