import { readFile, stat, lstat } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { z } from "zod";

export const projectDir = z
  .string()
  .optional()
  .describe(
    "Absolute path to the active project directory. Pass this for project defaults, especially with external media. Otherwise searches from local media or the working directory.",
  );

async function entryAt(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
async function findConfig(dir) {
  if (!isAbsolute(dir) || !(await stat(dir)).isDirectory())
    throw Error("Use an absolute project directory.");
  while (true) {
    const path = join(dir, "device-studio.json");
    const entry = await entryAt(path);
    if (entry) {
      if (!entry.isFile() || entry.size > 16384)
        throw Error("Expected a small regular device-studio.json file.");
      return path;
    }
    const parent = dirname(dir);
    if (parent === dir || (await entryAt(join(dir, ".git")))) return;
    dir = parent;
  }
}

export async function resolveProject(args, style, kind) {
  const { projectDir, ...options } = args;
  const source = options.media ?? options.clips?.[0]?.media;
  const mediaDir = source && isAbsolute(source) ? dirname(source) : null;
  const path = await findConfig(projectDir ?? mediaDir ?? process.cwd());
  let defaults = {};
  if (path) {
    let data;
    try {
      data = JSON.parse(await readFile(path, "utf8"));
    } catch {
      throw Error("Cannot read valid JSON from " + path);
    }
    const result = z.object(style).partial().strict().safeParse(data);
    if (!result.success)
      throw Error(
        "Invalid device-studio.json settings: " +
          result.error.issues.map((i) => i.path.join(".") || i.code).join(", "),
      );
    defaults = result.data;
  }
  if (options.bank && options.bank !== (defaults.bank ?? "X posts"))
    delete defaults.shot;
  if (options.device && options.device !== (defaults.device ?? "phone"))
    delete defaults.finish;
  if (options.scope && options.scope !== "one") delete defaults.shot;
  const merged = {
    device: "phone",
    bank: "X posts",
    ...defaults,
    ...options,
    kind,
  };
  return { options: merged, path };
}
