import { z } from "zod";

export function studioTools({ studio }, { projectDir, resolveProject }) {
  const tools = [];
  const device = z
    .enum(["phone", "ipad", "duo", "galaxy"])
    .optional()
    .describe("iPhone 18 Pro, 13-inch iPad Pro, Duo or Galaxy. Duo and Galaxy select the desk.");
  const scene = z.enum(["studio", "desk"]).optional()
    .describe("Studio or the fixed overhead Dawn Desk.");
  const percent = z.number().int().min(0).max(100).optional();
  const common = {
    device,
    scene,
    keyboard: z.boolean().optional().describe("Show the desk keyboard."),
    pen: z.boolean().optional().describe("Show the desk pen."),
    angle: z.number().int().min(0).max(180).optional()
      .describe("Opening in degrees for Duo → Set angle. Zero is closed."),
    cover: z.string().min(1).optional()
      .describe("Absolute local PNG, JPEG or WebP for the Duo cover. Otherwise uses the same screen."),
    media: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Absolute local screen image or video path. Omit for the demo screen.",
      ),
    bank: z.string().optional(),
    shot: z
      .string()
      .optional()
      .describe("Name from list_presets. Defaults to first shot."),
    finish: z.string().optional(),
    fit: z.enum(["Fill", "Fit", "Stretch"]).optional(),
    ratio: z.enum(["16:9", "9:16", "1:1", "4:3", "4:5"]).optional(),
    orientation: z.enum(["Portrait", "Landscape"]).optional(),
    background: z
      .string()
      .regex(/^#[\da-fA-F]{6}$/)
      .optional(),
    glare: z
      .number()
      .int()
      .min(0)
      .max(55)
      .optional()
      .describe("Screen reflection strength in percent. Use 0 for clear glass."),
    blur: percent,
    halation: percent,
  };
  const { media, cover, ...style } = common;
  function register(name, kind, description, inputSchema) {
    tools.push([
      name,
      {
        description,
        inputSchema: { ...inputSchema, projectDir },
        annotations: {
          readOnlyHint: kind === "catalog",
          destructiveHint: false,
          openWorldHint: false,
        },
      },
      async (args, extra) => {
        try {
          if (args.clips) {
            if (args.media || args.shot || args.speed || args.scope !== "one")
              throw Error("Use clips instead of media, shot, speed or scope.");
            args.scope = "clips";
          }
          if (args.scope && args.scope !== "one" && (args.shot || args.speed))
            throw Error("Use shot and speed only for a single shot.");
          const progressToken = extra._meta?.progressToken;
          let elapsed = 0;
          const timer = setInterval(() => {
            if (progressToken !== undefined)
              extra
                .sendNotification({
                  method: "notifications/progress",
                  params: {
                    progressToken,
                    progress: (elapsed += 10),
                    message: "Rendering in Device Studio (seconds elapsed)",
                  },
                })
                .catch(() => {});
          }, 10000);
          try {
            const { options, path } = await resolveProject(args, style, kind);
            const result = await studio(options, extra.signal);
            if (path) result.projectConfig = path;
            return {
              content: [{ type: "text", text: JSON.stringify(result) }],
            };
          } finally {
            clearInterval(timer);
          }
        } catch (e) {
          return {
            isError: true,
            content: [{ type: "text", text: e.message }],
          };
        }
      },
    ]);
  }
  register(
    "list_presets",
    "catalog",
    "List scenes, banks, shots and finishes for the selected device and scene.",
    { device, scene },
  );
  register(
    "render_image",
    "image",
    "Save a high-resolution local PNG mockup. Returns an absolute path. Frame is a fraction of the shot.",
    { ...common, frame: z.number().min(0).max(1).default(0.5) },
  );
  register(
    "render_video",
    "video",
    "Save a local MP4 mockup. Use clips for an ordered multi-video timeline, or choose one shot, all six or a random mix. Returns an absolute path.",
    {
      ...common,
      clips: z
        .array(
          z.object({
            media: z.string().min(1),
            start: z.number().nonnegative().default(0),
            seconds: z.number().min(0.1),
            shot: z.string().optional(),
          }),
        )
        .min(1)
        .optional()
        .describe(
          "Ordered local videos with per-clip start and length in seconds and optional shot. Overrides global duration.",
        ),
      scope: z.enum(["one", "all", "mix"]).default("one"),
      seconds: z
        .number()
        .int()
        .min(1)
        .max(120)
        .default(5)
        .describe(
          "Total for mix. Otherwise base seconds per shot before speed adjustment.",
        ),
      speed: z.number().min(0.25).max(4).multipleOf(0.05).optional(),
      quality: z.enum(["720", "1080", "2160"]).default("1080"),
      fps: z.enum(["24", "30", "60"]).default("30"),
      sound: z.enum(["off", "score"]).default("off"),
      shutter: z.enum(["0", "0.25", "0.5"]).optional(),
      pace: z
        .enum(["1.25", "2.5", "4"])
        .optional()
        .describe("Average seconds per cut for mix"),
    },
  );
  return tools;
}
