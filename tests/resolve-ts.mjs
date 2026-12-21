import { registerHooks } from "node:module";

/**
 * Lets Node's built-in test runner load lib/ as written. Its imports leave off
 * ".ts" (`from "./sheets"`), which the bundler allows and Node does not, so a
 * relative import Node can't find is retried with ".ts" on the end.
 *
 * Needs Node 22.15+ (module.registerHooks).
 */
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const relative = specifier.startsWith("./") || specifier.startsWith("../");
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !relative) throw error;
      return nextResolve(`${specifier}.ts`, context);
    }
  },
});
