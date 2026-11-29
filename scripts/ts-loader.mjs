// Lets plain Node run scripts that import the application's TypeScript data files.
// Usage: node --import ./scripts/ts-loader.mjs scripts/<script>.mjs
// Node 22.6+ strips types natively; the hooks only resolve "@/" and extension-less paths.
import { register } from "node:module";

register("./ts-loader-hooks.mjs", import.meta.url);
