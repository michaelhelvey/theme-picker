import assert from "node:assert";
import cp from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, inspect } from "node:util";
import { z } from "zod";

const USAGE = `
theme v1.0.0

apply a theme to one or more applications at the same time

USAGE:
  theme [OPTIONS]           prints the list of available themes
  theme [OPTIONS] <THEME>   applies the given theme

OPTIONS:
  -h                        show this message and exit with code 0
  -v                        enable verbose logging output
`;

/**
 * An error that is intended to be shown to the user (e.g. a validation error), rather than an
 * internal, unexpected defect (use the regular `Error` class for that).
 */
class UserError extends Error {}

/**
 * Trims arguments to just the positional arguments following the script name, e.g. for `bun run
 * ./src/index.ts <arguments>` strips to `<arguments>`.  Assumes that the CLI is being run as a
 * script, and not as a pre-compiled executable.
 */
function argvAfterExe(args = process.argv) {
  const i = args.findIndex((a) => a.endsWith(".ts"));
  assert.notEqual(i, -1, "Could not find positional arg ending with '.ts'");
  return args.slice(i + 1);
}

type Logger = ReturnType<typeof createLogger>;

/**
 * Creates a logger interface with a module name, a verbosity level, and a configurable stream.
 */
function createLogger(module: string, verbose = false, stream = process.stderr) {
  return {
    debug: (message: string, ...args: any[]) => {
      if (!verbose) return;
      stream.write(`[DEBUG]: (${module}): ${message} ${args.length ? inspect(args) : ""}\n`);
    },
    info: (message: string, ...args: any[]) => {
      stream.write(`[INFO]: (${module}): ${message} ${args.length ? inspect(args) : ""}\n`);
    },
  };
}

/**
 * Represents the positional commandline arguments accepted by the CLI.
 */
type Arguments = { theme: string };

/**
 * Parses a raw positional arguments list obtained from process.argv into an `Arguments` struct.
 */
function parseProgramArguments(args: unknown): Arguments {
  if (!Array.isArray(args))
    throw new UserError(`Expected list of arguments, received ${inspect(args)}`);
  const theme = args[0];
  if (!theme || args.length > 1)
    throw new UserError(`Expected a single theme argument, received ${inspect(args)}`);

  return { theme };
}

const DEFAULT_THEME_DIR = path.join(
  path.dirname(fileURLToPath(new URL(import.meta.url))),
  "../themes",
);

/**
 * Discovers available theme modules and returns an absolute list of file paths to them.
 */
function discoverThemes(logger: Logger, dir?: string): string[] {
  let themesDir = dir;
  if (!themesDir) themesDir = process.env.THEME_PICKER_THEMES_DIR;
  if (!themesDir) themesDir = DEFAULT_THEME_DIR;

  logger.debug("discovering themes from directory", themesDir);

  const themes = fs.readdirSync(themesDir, { withFileTypes: true });

  return themes
    .filter((t) => t.isFile() || t.isSymbolicLink())
    .map((t) => path.resolve(themesDir, t.name));
}

function themeNameFromPath(themePath: string) {
  return path.basename(themePath, ".ts");
}

async function loadTheme(themePath: string): Promise<Theme> {
  const module: unknown = await import(themePath);
  const theme = themeExport(module);
  assert.ok(isTheme(theme), `theme module '${themePath}' does not export a valid theme`);
  return theme;
}

function themeExport(module: unknown): unknown {
  return typeof module === "object" && module !== null && "default" in module
    ? module.default
    : module;
}

function isTheme(value: unknown): value is Theme {
  return typeof value === "object" && value !== null && "ghostty" in value && "neovim" in value;
}

export type Theme = {
  ghostty: {
    font: {
      fontFamily: string;
      fontSize: number;
      /** Applies Ghostty's `font-thicken` setting when present. */
      fontThicken?: boolean;
    };
    /** Theme files to write before Ghostty reads the `theme` setting. */
    themeFiles?: {
      path: string;
      content: string;
    }[];
    theme: {
      type: "builtin";
      /** A Ghostty `theme` value: one name, or a list such as `dark:A,light:B`. */
      name: string;
    };
  };
  neovim: {
    target: string;
    code: string;
  };
};

type GhosttyTheme = Theme["ghostty"];
type NeovimTheme = Theme["neovim"];

/**
 * Expands a leading `~` in a path to the current user's home directory.
 */
function expandHome(filePath: string): string {
  if (filePath === "~") return os.homedir();
  if (filePath.startsWith("~/")) return path.join(os.homedir(), filePath.slice(2));
  return filePath;
}

/**
 * The maximum time for one external command. A healthy command finishes in less than 200ms. An
 * application that does not respond (e.g. a Neovim that waits at a prompt) must not stop the CLI.
 */
const COMMAND_TIMEOUT_MS = 500;
const TimeoutError = z.object({ code: z.literal("ETIMEDOUT") });

function runCommand(logger: Logger, command: string, args: string[]): boolean {
  const result = cp.spawnSync(command, args, { encoding: "utf-8", timeout: COMMAND_TIMEOUT_MS });
  if (TimeoutError.safeParse(result.error).success) {
    logger.info(`'${command} ${args[0]}' did not finish in ${COMMAND_TIMEOUT_MS}ms, skipped`);
    return false;
  }
  if (result.error) {
    logger.debug(`could not start '${command}': ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    logger.debug(`'${command}' exited with status ${result.status}: ${result.stderr.trim()}`);
    return false;
  }

  return true;
}

interface ApplicationThemeWriter {
  /* debug name for the writer */
  name: string;
  /* how to apply the theme to the required files */
  apply: () => void;
  /* update the application programmaticaly */
  reload: () => void;
}

function isIgnoredGhosttyLine(line: string): boolean {
  return line.trim().length === 0 || line.startsWith("#");
}

function parseGhosttyLine(line: string): [key: string, value: string] {
  const [key, value] = line.split(/\s+=\s+/);
  assert.ok(
    key?.length && value?.length,
    `expected each line of a valid ghostty config file to be a key/value pair, received ${line}`,
  );

  return [key, value];
}

/**
 * Parses a Ghostty config file of key/value pairs into a JS dictionary.
 */
function parseGhosttyConfig(fileContents: string): Record<string, string> {
  const result: Record<string, string> = {};

  for (const line of fileContents.split(/[\r\n]+/g)) {
    if (isIgnoredGhosttyLine(line)) continue;

    const [key, value] = parseGhosttyLine(line);
    result[key] = value;
  }

  return result;
}

/**
 * Config keys that override the colors of the `theme` setting. The theme owns the colors, thus
 * these keys must not stay in the config.
 */
const GHOSTTY_COLOR_KEYS = [
  "background",
  "foreground",
  "cursor-color",
  "cursor-text",
  "selection-background",
  "selection-foreground",
  "palette",
];

function applyGhosttyTheme(
  theme: GhosttyTheme,
  config: Record<string, string>,
): Record<string, string> {
  const result = { ...config };
  const fontFamily = `"${theme.font.fontFamily}"`;

  result["font-family"] = fontFamily;
  result["font-family-bold"] = fontFamily;
  result["font-family-italic"] = fontFamily;
  result["font-family-bold-italic"] = fontFamily;
  result["font-size"] = String(theme.font.fontSize);
  result["font-thicken"] = String(theme.font.fontThicken ?? false);
  result["theme"] = theme.theme.name;

  for (const key of GHOSTTY_COLOR_KEYS) delete result[key];

  return result;
}

/**
 * Given a configuration object of key/value pairs, writes them out to a file.
 */
function writeGhosttyConfig(config: Record<string, string>, filePath: string) {
  let result = "";
  for (const key of Object.keys(config).toSorted()) {
    const value = config[key];
    assert.ok(value);

    result += `${key} = ${value}\n`;
  }

  fs.writeFileSync(filePath, result);
}

/**
 * Creates a ApplicationThemeWriter for Ghostty for a given theme.
 */
function ghosttyThemeWriter(logger: Logger, theme: GhosttyTheme) {
  return {
    name: "Ghostty",
    apply: () => {
      for (const themeFile of theme.themeFiles ?? []) {
        const filePath = expandHome(themeFile.path);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, themeFile.content);
      }

      const configFile = path.join(os.homedir(), ".config", "ghostty", "config");
      const fileContents = fs.readFileSync(configFile, { encoding: "utf-8" });
      const config = parseGhosttyConfig(fileContents);
      const newContents = applyGhosttyTheme(theme, config);
      writeGhosttyConfig(newContents, configFile);
    },
    reload: () => {
      const GHOSTTY_RELOAD_SCRIPT = `if application "Ghostty" is running then
        tell application "System Events" to tell process "Ghostty" to click menu item "Reload Configuration" of menu "Ghostty" of menu bar item "Ghostty" of menu bar 1
      end if`;
      runCommand(logger, "osascript", ["-e", GHOSTTY_RELOAD_SCRIPT]);
    },
  } satisfies ApplicationThemeWriter;
}

const REX_DOMAIN = "com.superlogical.rex";
const GHOSTTY_THEME_DIRS = [
  path.join(os.homedir(), ".config", "ghostty", "themes"),
  "/Applications/Ghostty.app/Contents/Resources/ghostty/themes",
];

function findGhosttyTheme(name: string): string | undefined {
  return GHOSTTY_THEME_DIRS.map((dir) => path.join(dir, name)).find((themePath) =>
    fs.existsSync(themePath),
  );
}

type Appearance = "dark" | "light";
const APPEARANCES: Appearance[] = ["dark", "light"];

/**
 * The Rex theme slots that show a Ghostty `theme` value. Rex has one theme slot for each
 * appearance and refuses a theme that does not match the slot, e.g. a dark theme in the light slot.
 */
type RexThemeSlots = [appearance: Appearance, name: string][];

/**
 * Gets the appearance of a Ghostty theme file from the luminance of its background color.
 */
function ghosttyThemeAppearance(name: string): Appearance {
  const themePath = findGhosttyTheme(name);
  assert.ok(themePath, `could not find Ghostty theme file for '${name}'`);

  const background = parseGhosttyConfig(fs.readFileSync(themePath, "utf-8"))["background"];
  const hex = background?.match(/^#?([0-9a-f]{6})$/i)?.[1];
  assert.ok(hex, `Ghostty theme '${name}' has no '#rrggbb' background, received ${background}`);

  const luminance = [0.2126, 0.7152, 0.0722].reduce(
    (sum, weight, i) => sum + (weight * parseInt(hex.slice(i * 2, i * 2 + 2), 16)) / 255,
    0,
  );

  return luminance < 0.5 ? "dark" : "light";
}

/**
 * Converts a Ghostty `theme` value into Rex theme slots. A list such as `dark:A,light:B` fills
 * each slot. One name fills only the slot of its appearance, and the other slot keeps its theme.
 *
 * @example
 * rexThemeSlots("dark:Night Owl,light:dayowl");
 * // [["dark", "Night Owl"], ["light", "dayowl"]]
 * rexThemeSlots("Carbonfox");
 * // [["dark", "Carbonfox"]]
 */
function rexThemeSlots(value: string): RexThemeSlots {
  const entries = value.split(",").map((entry) => entry.trim());

  if (entries.length === 1 && !/^(dark|light):/.test(value)) {
    return [[ghosttyThemeAppearance(value), value]];
  }

  return APPEARANCES.map((appearance): [Appearance, string] => {
    const prefix = `${appearance}:`;
    const name = entries
      .find((entry) => entry.startsWith(prefix))
      ?.slice(prefix.length)
      .trim();
    assert.ok(name, `Ghostty theme '${value}' has no ${appearance} theme`);
    return [appearance, name];
  });
}

/**
 * Creates an ApplicationThemeWriter for Rex. Rex imports Ghostty theme files, so this writer
 * imports the Ghostty theme, selects it for each appearance, and writes the font settings to the
 * Rex preferences.
 */
function rexThemeWriter(logger: Logger, theme: GhosttyTheme) {
  return {
    name: "Rex",
    apply: () => {
      const slots = rexThemeSlots(theme.theme.name);
      logger.debug("selected Rex themes", slots);

      const themePaths = slots
        .map(([, name]) => findGhosttyTheme(name))
        .filter((themePath): themePath is string => themePath !== undefined);

      for (const themePath of themePaths) {
        runCommand(logger, "rex", [
          "--autostart=false",
          "do",
          "client.theme.import",
          `path=${themePath}`,
        ]);
      }

      /*
       * Import adds or updates a theme by file name, but it does not select a theme that Rex
       * already has.
       */
      for (const [appearance, name] of slots) {
        const selected = runCommand(logger, "rex", [
          "--autostart=false",
          "do",
          `client.setting.themes.${appearance}.palette`,
          `value=${name}`,
        ]);
        if (!selected) logger.info(`Rex did not select '${name}' for ${appearance} mode`);
      }

      runCommand(logger, "defaults", [
        "write",
        REX_DOMAIN,
        "Workspace.terminalFontName",
        "-string",
        theme.font.fontFamily,
      ]);
      runCommand(logger, "defaults", [
        "write",
        REX_DOMAIN,
        "Workspace.terminalFontPointSize",
        "-float",
        String(theme.font.fontSize),
      ]);
    },
    reload: () => {
      runCommand(logger, "rex", [
        "--autostart=false",
        "do",
        "client.setting.terminal.typography.font",
        `value=${theme.font.fontFamily}`,
      ]);
      runCommand(logger, "rex", [
        "--autostart=false",
        "do",
        "client.setting.terminal.typography.size",
        `value=${theme.font.fontSize}`,
      ]);
    },
  } satisfies ApplicationThemeWriter;
}

/**
 * Tests whether a process is still running. The Neovim server socket name contains its process
 * ID, so this discards sockets that a closed editor left behind.
 */
function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Finds the addresses of running Neovim servers. Neovim writes a socket named with its process ID
 * under the temporary directory, and a child Neovim process exposes its address in `NVIM`.
 */
function nvimServerAddresses(): string[] {
  const fromEnvironment = [process.env.NVIM, process.env.NVIM_LISTEN_ADDRESS].filter(
    (address): address is string => typeof address === "string" && address.length > 0,
  );
  const socketPattern = path.join(os.tmpdir(), "nvim.*", "*", "nvim.*.*");
  const fromSockets = fs
    .globSync(socketPattern, { withFileTypes: true })
    .filter((entry) => entry.isSocket() && isProcessAlive(Number(entry.name.split(".")[1])))
    .map((entry) => path.join(entry.parentPath, entry.name));

  return [...new Set([...fromEnvironment, ...fromSockets])];
}

/**
 * Builds the Lua that makes a running Neovim read the new theme. The theme is a lazy.nvim spec,
 * so the script reloads the spec and then reloads each plugin from it, which runs its `config`.
 * Themes put their autocommands in the `theme-picker-colors` group. The script deletes this group,
 * thus the autocommands of the previous theme do not load it again.
 */
function neovimReloadScript(themePath: string): string {
  return `(function()
pcall(vim.api.nvim_del_augroup_by_name, 'theme-picker-colors')
local target = ${JSON.stringify(themePath)}
local ok, spec = pcall(dofile, target)
if not ok then
  error(spec)
end
local ok_lazy, plugin = pcall(require, "lazy.core.plugin")
if not ok_lazy then
  if vim.g.colors_name then
    vim.cmd.colorscheme(vim.g.colors_name)
  end
  return true
end
local relative = target:match("/lua/(.+)%.lua$")
if relative then
  package.loaded[relative:gsub("/", ".")] = nil
end
plugin.load()
local Config = require("lazy.core.config")
local Loader = require("lazy.core.loader")
local Spec = plugin.Spec
local reloaded = {}
for _, entry in ipairs(spec) do
  local name = entry.name
  if not name and type(entry[1]) == "string" then
    name = Spec.get_name(entry[1])
  end
  local loaded = name and Config.plugins[name]
  if loaded then
    table.insert(reloaded, name)
  end
end
for _, name in ipairs(reloaded) do
  Loader.reload(Config.plugins[name])
end
return true
end)()`;
}

/**
 * Makes every running Neovim server read the new theme without a restart.
 */
function reloadNeovimTheme(logger: Logger, themePath: string) {
  const servers = nvimServerAddresses();
  if (servers.length === 0) {
    logger.debug("no running Neovim server to reload");
    return;
  }

  const expression = `luaeval(${JSON.stringify(neovimReloadScript(themePath))})`;
  for (const server of servers) {
    runCommand(logger, "nvim", ["--server", server, "--remote-expr", expression]);
  }
}

/**
 * Creates an ApplicationThemeWriter for Neovim.
 */
function neovimThemeWriter(logger: Logger, theme: NeovimTheme) {
  const target = expandHome(theme.target);

  return {
    name: "Neovim",
    apply: () => {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, theme.code);
    },
    reload: () => reloadNeovimTheme(logger, target),
  } satisfies ApplicationThemeWriter;
}

/**
 * For a collection of ApplicationThemeWriter, writes out the given theme.
 */
function writeTheme(logger: Logger, ...writers: ApplicationThemeWriter[]) {
  for (const writer of writers) {
    logger.debug(`applying theme for '${writer.name}'`);
    writer.apply();
    writer.reload();
    logger.info(`applied theme for '${writer.name}'`);
  }
}

function exitForHelp(help: boolean | undefined) {
  if (!help) return;

  console.log(USAGE.trim());
  process.exit(0);
}

function printThemes(themeNames: string[]) {
  const sorted = themeNames.toSorted();
  console.log(`discovered ${sorted.length} themes:`);
  for (const name of sorted) {
    console.log(`\t ${name}`);
  }
}

function requestFromPositionals(positionals: string[]): string[] {
  return positionals[0] === "apply" ? positionals.slice(1) : positionals;
}

function isListRequest(args: string[]): boolean {
  return args.length === 0 || args[0] === "list";
}

function selectThemePath(themeNameToPath: Record<string, string>, args: string[]): string {
  const { theme } = parseProgramArguments(args);
  const themePath = themeNameToPath[theme];
  if (!themePath)
    throw new UserError(
      `theme '${theme}' is not available.  available themes: ${Object.keys(themeNameToPath).join(", ")}`,
    );

  return themePath;
}

async function main() {
  const options = {
    help: {
      type: "boolean",
      short: "h",
    },
    verbose: {
      type: "boolean",
      short: "v",
    },
  } as const;

  const { values, positionals } = parseArgs({
    args: argvAfterExe(),
    options,
    allowPositionals: true,
  });

  exitForHelp(values.help);

  const enableDebugLogging = values.verbose ?? parseInt(process.env.DEBUG ?? "") > 0;

  const logger = createLogger("index.ts", enableDebugLogging);
  logger.debug("read command line arguments: ", { values, positionals });

  const requested = requestFromPositionals(positionals);
  const availableThemeFiles = discoverThemes(logger);
  const themeNameToPath = availableThemeFiles.reduce<Record<string, string>>((acc, curr) => {
    acc[themeNameFromPath(curr)] = curr;
    return acc;
  }, {});

  if (isListRequest(requested)) {
    printThemes(Object.keys(themeNameToPath));
    return;
  }

  logger.info(`looking up theme ${requested[0]}`);
  const themePath = selectThemePath(themeNameToPath, requested);
  const themeModule = await loadTheme(themePath);

  const ghostty = ghosttyThemeWriter(logger, themeModule.ghostty);
  const rex = rexThemeWriter(logger, themeModule.ghostty);
  const neovim = neovimThemeWriter(logger, themeModule.neovim);
  writeTheme(logger, ghostty, rex, neovim);
}

try {
  await main();
} catch (e) {
  if (e instanceof UserError) {
    console.error(e.message);
    process.exit(1);
  }

  throw e;
}
