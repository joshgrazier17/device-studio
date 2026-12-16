import { selectRuntime } from "./update.mjs";
const runtime = await selectRuntime(new URL("../", import.meta.url));
await import(runtime);
