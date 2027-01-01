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
  const source = options.media ?? options.clips?.[0]?.media ?? options.cover;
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
  const deskOnly = (device) => device === "duo" || device === "galaxy";
  const bankScene = (bank) => bank.trim().toLowerCase() === "overhead" ? "desk" : "studio";
  const projectScene = defaults.scene ?? (deskOnly(defaults.device) ||
    (defaults.bank && bankScene(defaults.bank) === "desk") ? "desk" : "studio");
  const scene = options.scene ?? (options.bank ? bankScene(options.bank) :
    deskOnly(options.device) ? "desk" : projectScene);
  const device = options.device ??
    (scene === "studio" && deskOnly(defaults.device) ? "phone" : defaults.device ?? "phone");
  if (scene === "studio" && deskOnly(device)) throw Error("Use the desk scene for Duo and Galaxy.");
  if (options.bank && bankScene(options.bank) !== scene)
    throw Error("Use the Overhead bank for the desk and a Studio bank for studio.");
  const base = scene === "desk" ? { bank: "Overhead" } : { bank: "X posts" };
  if (scene !== projectScene || (defaults.bank && bankScene(defaults.bank) !== scene)) {
    delete defaults.bank;
    delete defaults.shot;
  }
  if (options.bank && options.bank !== (defaults.bank ?? base.bank))
    delete defaults.shot;
  if (device !== (defaults.device ?? "phone")) {
    delete defaults.finish;
    delete defaults.angle;
    if (scene === "desk") delete defaults.shot;
  }
  if (options.scope && options.scope !== "one") delete defaults.shot;
  if (options.angle !== undefined) delete defaults.shot;
  const merged = {
    ...base,
    ...defaults,
    ...options,
    device,
    scene,
    kind,
  };
  if (merged.cover && device !== "duo") throw Error("A separate cover requires Duo.");
  if (options.angle !== undefined && device !== "duo") throw Error("The hinge requires Duo.");
  if (device === "duo" && merged.angle !== undefined && !merged.shot && !merged.clips &&
      (!merged.scope || merged.scope === "one")) merged.shot = "Set angle";
  if (options.angle !== undefined && merged.shot?.toLowerCase() !== "set angle")
    throw Error("Use angle with the Duo Set angle shot.");
  return { options: merged, path };
}
