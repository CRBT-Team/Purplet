// Types for the virtual modules available to adapter entrypoints, see `src/build/rollup-plugin-*`.

declare module '$$config' {
  const config: import('./src/config/types').RuntimeConfig;
  export default config;
}

declare module '$$features' {
  const features: Array<import('./src/lib/hook').Feature>;
  export default features;
}

declare module '$$features/*' {
  const features: Array<import('./src/lib/hook').Feature>;
  export default features;
}

declare module '$$options' {
  const options: any;
  export default options;
}

declare module '$$adapter' {
  export const GatewayBot: typeof import('./src/lib/GatewayBot').GatewayBot;
  export type GatewayBot = import('./src/lib/GatewayBot').GatewayBot;
  export type GatewayBotOptions = import('./src/lib/GatewayBot').GatewayBotOptions;
  export const setGlobalEnv: typeof import('./src/lib/env').setGlobalEnv;
  export const setRestOptions: typeof import('./src/lib/env').setRestOptions;
  export const handleInteraction: typeof import('./entrypoints/runtime').handleInteraction;
  export const verifyRequest: typeof import('./entrypoints/runtime').verifyRequest;
}
