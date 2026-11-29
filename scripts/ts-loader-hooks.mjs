import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [".ts", ".tsx", "/index.ts", "/index.tsx"];

function hasExtension(specifier) {
  return /\.[a-z0-9]+$/i.test(specifier);
}

export async function resolve(specifier, context, nextResolve) {
  let target = null;
  if (specifier.startsWith("@/")) {
    target = path.join(root, "src", specifier.slice(2));
  } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    target = fileURLToPath(new URL(specifier, context.parentURL));
  }
  if (target && !hasExtension(target)) {
    for (const extension of candidates) {
      if (existsSync(target + extension)) {
        return nextResolve(pathToFileURL(target + extension).href, context);
      }
    }
  } else if (target && specifier.startsWith("@/")) {
    return nextResolve(pathToFileURL(target).href, context);
  }
  return nextResolve(specifier, context);
}
