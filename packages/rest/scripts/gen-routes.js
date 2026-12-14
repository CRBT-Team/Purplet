#!/usr/bin/env node
import { execSync } from 'child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { dirname, join } from 'path';

const capitalize = str => str[0].toUpperCase() + str.slice(1);

if (!existsSync('discord-api-docs')) {
  execSync('git clone --depth 1 https://github.com/discord/discord-api-docs');
} else {
  execSync('git pull', { cwd: 'discord-api-docs' });
}

const docs = 'discord-api-docs/developers/';

// A group can span several pages, so groups don't move when Discord splits a page.
const routeMap = {
  Application: ['resources/application.mdx'],
  ApplicationCommand: ['interactions/application-commands.mdx'],
  ApplicationRoleConnectionMetadata: ['resources/application-role-connection-metadata.mdx'],
  AuditLog: ['resources/audit-log.mdx'],
  AutoModeration: ['resources/auto-moderation.mdx'],
  Channel: ['resources/channel.mdx', 'resources/message.mdx'],
  Emoji: ['resources/emoji.mdx'],
  Entitlement: ['resources/entitlement.mdx'],
  Gateway: ['events/gateway.mdx'],
  Guild: ['resources/guild.mdx'],
  GuildScheduledEvent: ['resources/guild-scheduled-event.mdx'],
  GuildTemplate: ['resources/guild-template.mdx'],
  InteractionResponse: ['interactions/receiving-and-responding.mdx'],
  Invite: ['resources/invite.mdx'],
  Oauth2: ['topics/oauth2.mdx'],
  Poll: ['resources/poll.mdx'],
  Sku: ['resources/sku.mdx'],
  Soundboard: ['resources/soundboard.mdx'],
  StageInstance: ['resources/stage-instance.mdx'],
  Sticker: ['resources/sticker.mdx'],
  Subscription: ['resources/subscription.mdx'],
  User: ['resources/user.mdx'],
  Voice: ['resources/voice.mdx'],
  Webhook: ['resources/webhook.mdx'],
};

/** Turns Discord's MDX docs back into the markdown dialect the parser below was written for. */
function normalize(mdx) {
  return mdx
    .replaceAll('\r\n', '\n')
    .replace(
      /^## (.+)\n<Route method="(\w+)">(.+)<\/Route>/gm,
      (_, name, method, path) =>
        `## ${name} % ${method} ${path.replace(/\[\\\{([\w.]+)\\\}\]\(([^)]*)\)/g, '{$1#$2}')}`
    )
    .replace(/^<ManualAnchor .*\/>\n/gm, '')
    .replace(/^<(Danger|Warning|Info|Note)>\n([\s\S]*?)\n<\/\1>/gm, (_, kind, text) =>
      [kind.toLowerCase(), ...text.split('\n')].map(x => '> ' + x).join('\n')
    )
    .replace(/\]\(\/developers\//g, '](https://docs.discord.com/developers/');
}

const overrides = {
  noBody: [
    'pinMessage',
    'consumeAnEntitlement',
    'endPoll',
    'addTargetUser',
    //
    'crosspostMessage',
    'createReaction',
    'triggerTypingIndicator',
    'pinMessage',
    'joinThread',
    'addThreadMember',
    'addGuildMemberRole',
    'syncGuildTemplate',
    'createGuildSticker',
  ],
  typeBase: {
    getCurrentApplication: 'Discord.RESTGetCurrentApplication',
    editCurrentApplication: 'Discord.RESTPatchCurrentApplication',
    getApplicationRoleConnectionMetadataRecords:
      'Discord.RESTGetAPIApplicationRoleConnectionMetadata',
    updateApplicationRoleConnectionMetadataRecords:
      'Discord.RESTPutAPIApplicationRoleConnectionMetadata',
    getChannelPins: 'Discord.RESTGetAPIChannelMessagesPins',
    getPinnedMessages: 'Discord.RESTGetAPIChannelPins',
    listPublicArchivedThreads: 'Discord.RESTGetAPIChannelThreadsArchivedPublic',
    listPrivateArchivedThreads: 'Discord.RESTGetAPIChannelThreadsArchivedPrivate',
    createApplicationEmoji: 'Discord.RESTPostAPIApplicationEmoji',
    listEntitlements: 'Discord.RESTGetAPIEntitlements',
    getEntitlement: 'Discord.RESTGetAPIEntitlement',
    consumeAnEntitlement: 'Discord.RESTPostAPIEntitlementConsume',
    createTestEntitlement: 'Discord.RESTPostAPIEntitlement',
    addTargetUser: 'Discord.RESTPutAPIInviteTargetUser',
    updateTargetUsers: 'Discord.RESTPutAPIInviteTargetUsers',
    getAnswerVoters: 'Discord.RESTGetAPIPollAnswerVoters',
    endPoll: 'Discord.RESTPostAPIPollExpire',
    listSKUs: 'Discord.RESTGetAPISKUs',
    sendSoundboardSound: 'Discord.RESTPostAPISendSoundboardSound',
    createGuildSoundboardSound: 'Discord.RESTPostAPIGuildSoundboardSound',
    listStickerPacks: 'Discord.RESTGetStickerPacks',
    getSKUSubscription: 'Discord.RESTGetAPISKUSubscription',
    listSKUSubscriptions: 'Discord.RESTGetAPISKUSubscriptions',
    getCurrentUserVoiceState: 'Discord.RESTGetAPIGuildVoiceStateCurrentMember',
    createMessage: 'Discord.RESTPostAPIChannelMessage',
    deleteAllReactions: 'Discord.RESTDeleteAPIChannelAllMessageReactions',
    getReactions: 'Discord.RESTGetAPIChannelMessageReactionUsers',
    createChannelInvite: 'Discord.RESTPostAPIChannelInvite',
    startThreadFromMessage: 'Discord.RESTPostAPIChannelMessagesThreads',
    modifyCurrentUserNick: 'Discord.RESTPatchAPICurrentGuildMemberNickname',
    createGuildEmoji: 'Discord.RESTPostAPIGuildEmoji',
    createGuildChannel: 'Discord.RESTPostAPIGuildChannel',
    modifyGuildChannelPositions: 'Discord.RESTPatchAPIGuildChannelPositions',
    listActiveGuildThreads: 'Discord.RESTGetAPIGuildThreads',
    getGuildRoles: 'Discord.RESTGetAPIGuildRoles',
    modifyGuildMFALevel: 'Discord.RESTPostAPIGuildsMFA',
    getGuildPruneCount: 'Discord.RESTGetAPIGuildPruneCount',
    getGuildVoiceRegions: 'Discord.RESTGetAPIGuildVoiceRegions',
    getGuildWidgetSettings: 'Discord.RESTGetAPIGuildWidgetSettings',
    modifyGuildWidget: 'Discord.RESTPatchAPIGuildWidgetSettings',
    modifyCurrentUserVoiceState: 'Discord.RESTPatchAPIGuildVoiceStateCurrentMember',
    listNitroStickerPacks: 'Discord.RESTGetNitroStickerPacks',
    createGuildScheduledEvent: 'Discord.RESTPostAPIGuildScheduledEvent',
    createGuildFromGuildTemplate: 'Discord.RESTPostAPITemplateCreateGuild',
    syncGuildTemplate: 'Discord.RESTPutAPIGuildTemplateSync',
    getCurrentBotApplicationInformation: 'Discord.RESTGetAPIOAuth2CurrentApplication',
    getCurrentAuthorizationInformation: 'Discord.RESTGetAPIOAuth2CurrentAuthorization',
    createStageInstance: 'Discord.RESTPostAPIStageInstance',
    createGuildSticker: 'Discord.RESTPostAPIGuildSticker',
    getCurrentUserGuildMember: 'Discord.RESTGetCurrentUserGuildMember',
    createDM: 'Discord.RESTPostAPICurrentUserCreateDMChannel',
    createGroupDM: 'Discord.RESTPostAPICurrentUserCreateDMChannel',
    listVoiceRegions: 'Discord.RESTGetAPIGuildVoiceRegions',
    createWebhook: 'Discord.RESTPostAPIChannelWebhook',
    listJoinedPrivateArchivedThreads: 'Discord.RESTGetAPIChannelUsersThreadsArchived',
    createAutoModerationRule: 'Discord.RESTPostAPIAutoModerationRule',
  },
  body: {
    updateTargetUsers: 'Discord.RESTPutAPIInviteTargetUsersFormDataBody',
    createGroupDM: '{ access_tokens: string[]; nicks: Record<string, string> }',
    executeSlackCompatibleWebhook: 'any',
    executeGitHubCompatibleWebhook: 'any',
  },
  query: {
    listPublicArchivedThreads: '{ before?: string; limit?: number }',
    listPrivateArchivedThreads: '{ before?: string; limit?: number }',
    getGlobalApplicationCommands: '{ with_localizations?: boolean }',
    getGuildApplicationCommands: '{ with_localizations?: boolean }',
    getWebhookMessage: '{ thread_id?: boolean }',
    editWebhookMessage: '{ thread_id?: boolean }',
    deleteWebhookMessage: '{ thread_id?: boolean }',
    listJoinedPrivateArchivedThreads: '{ limit?: number; before?: string; }',
  },
  result: {
    modifyCurrentMember: 'Discord.RESTGetAPIGuildMemberResult',
    modifyUserVoiceState: 'never',
  },
  form: {
    createGuildSticker:
      "Omit<Discord.RESTPostAPIGuildStickerFormDataBody, 'file'> & { file: FileData }",
  },
  deprecated: {
    getPinnedMessages: 'Use `getChannelPins` instead',
    createGroupDM: 'DMs created with this endpoint will not be shown in the Discord client',
  },
  noAuth: ['getGateway'],
  // Endpoints left out of the output.
  skip: ['pinMessagedeprecated', 'unpinMessagedeprecated'],
  rename: {
    getPinnedMessagesdeprecated: 'getPinnedMessages',
  },
  // Old name -> new name, for endpoints Discord renamed.
  aliases: {
    followNewsChannel: 'followAnnouncementChannel',
    getUserConnections: 'getCurrentUserConnections',
    listNitroStickerPacks: 'listStickerPacks',
    startThreadInForumChannel: 'startThreadInForumOrMediaChannel',
  },
};

const docBaseURL = 'https://docs.discord.com/developers';

function fileToDocURL(file) {
  return `${docBaseURL}/${file.replace(docs, '').replace('.mdx', '')}`;
}

// ## Endpoint name % METHOD /path/to/file
const regexEndpointHeader = /^## (.+) % (\w+) (\/.+)$/;

// We should split this function up. I opened a GitHub issue for this particular func:
// https://github.com/CRBT-Team/Purplet/issues/65
// eslint-disable-next-line complexity
function transformContents({ contents, filename }) {
  const lines = contents.split('\n').concat('## EOF');

  let currentEndpoint = null;
  let tempMatch = null;
  let i = 0;
  const tsSource = [];
  const jsSource = [];
  let mdContent = '';

  for (; i < lines.length; i++) {
    const line = lines[i];
    if ((tempMatch = line.match(regexEndpointHeader)) || line.startsWith('## ')) {
      if (currentEndpoint) {
        let camelCasedName = (
          currentEndpoint[1][0].toLowerCase() +
          currentEndpoint[1].slice(1).replace(/\s+(\w)/g, (match, p1) => p1.toUpperCase())
        )
          .replace('/', 'Or')
          .replace(/[^a-zA-Z0-9]/g, '');
        camelCasedName = overrides.rename[camelCasedName] ?? camelCasedName;

        const params = [];
        const method = currentEndpoint[2];
        let endpoint = currentEndpoint[3];
        let matched;
        while ((matched = /{([a-zA-Z_.]*?)#.*?}/g.exec(endpoint))) {
          const paramName = matched[1]
            .replace(/_[a-zA-Z]/g, x => x[1].toUpperCase())
            .replace(/\.[a-zA-Z]/g, match => match[1].toUpperCase());
          params.push(paramName);
          endpoint = endpoint.replace(matched[0], `\${${paramName}}`);
        }

        const deprecationNote =
          /> (?:danger|warning)\n> (Deprecated.*)/i.exec(mdContent) ??
          (overrides.deprecated[camelCasedName]
            ? [null, overrides.deprecated[camelCasedName]]
            : null);

        const jsdocMdContent = (
          (deprecationNote ? `@deprecated **${deprecationNote[1]}**\n\n` : '') +
          `## [${currentEndpoint[1]}](${fileToDocURL(filename)}#${currentEndpoint[1]
            .replaceAll(/[^a-zA-Z ]/g, '')
            .replaceAll(' ', '-')
            .toLowerCase()})\n\n` +
          mdContent //
            .replace(/\n.*following format(?:.|\n)*/, '')
            .replace(/\n##* (?:.|\n)*/, '')
        )
          .replace(/^######/gm, '###')
          .replace(/> (?:danger|warning)\n> (Deprecated.*)/gim, '')
          // Callouts become plain paragraphs, except the audit log reason one.
          .replace(/(?:^> .*\n?)+/gm, block => {
            const text = block.replace(/^> ?/gm, '').split('\n').slice(1).join(' ').trim();
            return text.includes('X-Audit-Log-Reason') ? '' : text + '\n';
          })
          // Escape `*/`, which would end the JSDoc comment.
          .replaceAll('*/', '*\\/')
          .replace(/\n\n+/g, '\n\n')
          .trim();

        // discord-api-types' rest types hard loosely based on the requesting url, so we
        // do that but implement every single edge case.

        // TODO: scan the discord-api-types package for types with matching jsdocs, and use those
        // I didn't consider that route until this was already mostly written, but that'd make it
        // more future proof, less effort, etc.
        const tsTypeNameBase =
          overrides.typeBase[camelCasedName] ??
          `Discord.REST${capitalize(method.toLowerCase())}API` +
            endpoint
              .slice(1)
              .split('/')
              .map(x => x.replace(/\${(.*)}/, (_, y) => `:${y.replace(/Id$/, '')}`))
              .join('/')
              .replace(
                'webhooks/:applicationId/:interactionToken/messages/@original',
                'interaction-original-response'
              )
              .replace(
                'webhooks/:applicationId/:interactionToken/messages/:messageId',
                'interaction-follow-up-response'
              )
              .replace('webhooks/:application/:interactionToken', 'InteractionFollowup')
              // .replace(':interaction/:interactionToken', ':interaction')
              .replace('users/@me', 'current-user')
              .replace('mfa', 'MFA')
              .replace('guilds/:guild/members/@me', 'current-guild-member')
              .replace('voice-states/:user', 'voice-state-user')
              .replace('voice-states/@me', 'voice-state-current-user')
              .replace('guilds/templates', 'templates')
              .replace('guilds/:guild/roles', 'guild-role')
              .replace('guilds/:guild/roles', 'guild-role')
              .replace('guilds/:guild/auto-moderation', 'auto-moderation')
              .replace(
                'applications/:application/guilds/:guild/commands/permissions',
                'guild-application-commands-permissions'
              )
              .replace(
                'applications/:application/guilds/:guild/commands/:command/permissions',
                'application-command-permissions'
              )
              .replace('github', 'GitHub')
              .replace('Followup/messages', 'Followup')
              .replace('thread-members/:user', 'thread-members')
              .replace('guilds/:guild/audit-logs', 'audit-log')
              .replace(':webhookToken', 'WithToken')
              .replace(/([a-z]+)s\/:.*?(\/|$)/g, '$1$2')
              .replace(/-[a-z]/g, x => x[1].toUpperCase())
              .replace('.png', 'Image')
              .replace('.json', 'JSON')
              .split('/')
              .filter(x => !x.startsWith(':') && !x.startsWith('@'))
              .map(capitalize)
              .join('');

        const routeValueJS =
          params.length === 0
            ? `"${endpoint}"`
            : `(${params.map(x => `${x}`).join(', ')}) => \`${endpoint}\``;

        const paramValueJS =
          params.length === 0 ? '' : `params: [${params.map(param => `"${param}"`).join(', ')}],`;
        const fileValueJS =
          mdContent.includes('reference#uploading-files') ||
          mdContent.includes('webhook#edit-webhook-message')
            ? `file: true,`
            : '';

        const noAuth = overrides.noAuth.includes(camelCasedName) ? 'auth: false,' : '';

        const reasonValueJS = mdContent.includes('X-Audit-Log-Reason') ? `reason: true,` : '';

        const queryValueJS = mdContent.includes('###### Query String Params')
          ? `query: ${overrides.query[camelCasedName] ?? `${tsTypeNameBase}Query`},`
          : '';

        const bodyValueJS =
          ['POST', 'PUT', 'PATCH'].includes(currentEndpoint[2]) &&
          !overrides.noBody.includes(camelCasedName)
            ? `body: ${overrides.body[camelCasedName] ?? `${tsTypeNameBase}JSONBody`},`
            : '';

        const formValueJS = overrides.form[camelCasedName]
          ? `form: ${overrides.form[camelCasedName]},`
          : '';

        const hasNoContent = mdContent.includes('204 No Content');
        const resultValueJS = `result: ${
          hasNoContent ? 'never' : (overrides.result[camelCasedName] ?? `${tsTypeNameBase}Result`)
        },`;

        const finalCodeSnippetTS = `  /**
   * ${jsdocMdContent.trim().replace(/\n/g, '\n   * ')}
   */
  ${camelCasedName}: Route<{
${[paramValueJS, queryValueJS, bodyValueJS, resultValueJS, fileValueJS, reasonValueJS, formValueJS]
  .filter(Boolean)
  .map(x => `    ${x}`)
  .join('\n')}
  }>,`;

        const finalCodeSnippetJS = `  ${camelCasedName}: {
    method: '${currentEndpoint[2]}',
    route: ${routeValueJS},${paramValueJS ? '\n    ' + paramValueJS : ''}${
      noAuth ? '\n    ' + noAuth : ''
    }
  },`;

        if (!overrides.skip.includes(camelCasedName)) {
          tsSource.push(finalCodeSnippetTS);
          jsSource.push(finalCodeSnippetJS);
          // Old names of renamed endpoints keep working, marked as deprecated.
          for (const [alias, target] of Object.entries(overrides.aliases)) {
            if (target !== camelCasedName) continue;
            const re = new RegExp(`\\b${camelCasedName}:`);
            tsSource.push(
              finalCodeSnippetTS
                .replace('/**\n', `/**\n   * @deprecated Renamed to \`${target}\`.\n   *\n`)
                .replace(re, `${alias}:`)
            );
            jsSource.push(finalCodeSnippetJS.replace(re, `${alias}:`));
          }
        }
      }

      mdContent = '';
      currentEndpoint = tempMatch;
    } else if (currentEndpoint) {
      mdContent += line + '\n';
    }
  }

  return { ts: tsSource, js: jsSource };
}

const data = Object.entries(routeMap).map(([exportName, files]) => {
  const parts = files.map(file =>
    transformContents({
      contents: normalize(readFileSync(docs + file, 'utf8')),
      filename: docs + file,
    })
  );
  return {
    ts: `
export type ${exportName} = RouteGroup<{
${parts.flatMap(x => x.ts).join('\n')}
}>;
export declare const ${exportName}: RouteGroupClass<${exportName}>;
`,
    js: `
export const ${exportName} = group({
${parts.flatMap(x => x.js).join('\n')}
});`,
  };
});

// Types that discord-api-types doesn't have become `any`, so the output always typechecks.
const require = createRequire(import.meta.url);
const known = new Set();
(function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) scan(full);
    else if (entry.name.endsWith('.d.ts')) {
      const source = readFileSync(full, 'utf8');
      for (const [, name] of source.matchAll(/export (?:declare )?(?:type|interface) (\w+)/g)) {
        known.add(name);
      }
    }
  }
})(join(dirname(require.resolve('discord-api-types/v10')), 'rest'));

const missing = new Set();
for (const group of data) {
  group.ts = group.ts.replace(/Discord\.(\w+)/g, (match, name) => {
    if (known.has(name)) return match;
    missing.add(name);
    return 'any';
  });
}
if (missing.size) {
  console.warn(`${missing.size} types missing from discord-api-types, typed as any:`);
  console.warn('  ' + [...missing].join('\n  '));
}

const finalFileTS = `// This file is generated by scripts/gen-routes.js
// Do not modify directly.
// @no-line-count

import type * as Discord from 'discord-api-types/rest';
import type { RawFile as FileData } from './types';
import type { Route, RouteGroup, RouteGroupClass } from './route-group';
${data.map(x => x.ts).join('\n')}`;

const finalFileJS = `// This file is generated by scripts/gen-routes.js
// Do not modify directly.
// @no-line-count

import { group } from './route-group';
${data.map(x => x.js).join('\n')}`;

writeFileSync('./src/routes.generated.d.ts', finalFileTS);
writeFileSync('./src/routes.generated.js', finalFileJS);
