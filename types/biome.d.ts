// Minimal declarations for Biome configuration helpers
// These exist because @biomejs/biome currently doesn't ship TypeScript types

declare module "@biomejs/biome" {
  import type { Config } from "@biomejs/cli";
  /**
   * Helper to positively-typed config objects. Simply returns its argument.
   * Using it in a .ts file gives you intellisense.
   */
  export function defineConfig<T extends Config>(cfg: T): T;
}
