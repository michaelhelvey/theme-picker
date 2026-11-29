import assert from "node:assert";
import cp from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, inspect } from "node:util";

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
    theme:
      | {
          type: "builtin";
          name: string;
        }
      | {
          type: "custom";
          background: string;
          foreground: string;
          cursorColor: string;
          cursorText: string;
          selectionBackground: string;
          selectionForeground: string;
          palette: [
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
          ];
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

function runCommand(logger: Logger, command: string, args: string[]): boolean {
  const result = cp.spawnSync(command, args, { encoding: "utf-8" });
  if (result.error) {
    logger.debug(`could not start '${command}': ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    const detail = result.stderr.trim();
    logger.debug(`'${command}' exited with status ${result.status}${detail ? `: ${detail}` : ""}`);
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
  if (theme.font.fontThicken !== undefined) {
    result["font-thicken"] = String(theme.font.fontThicken);
  }

  if (theme.theme.type === "builtin") {
    result["theme"] = theme.theme.name;
    return result;
  }

  const {
    background,
    foreground,
    cursorColor,
    cursorText,
    selectionBackground,
    selectionForeground,
    palette,
  } = theme.theme;

  delete result["theme"];
  result["background"] = background;
  result["foreground"] = foreground;
  result["cursor-color"] = cursorColor;
  result["cursor-text"] = cursorText;
  result["selection-background"] = selectionBackground;
  result["selection-foreground"] = selectionForeground;

  /*
   * Ghostty requires one `palette = N=COLOR` line per palette entry, so the
   * repeated lines are encoded in a single value. `writeGhosttyConfig` emits
   * the key once, so the remaining lines spell out the key themselves.
   */
  result["palette"] = palette.map((color, index) => `${index}=${color}`).join("\npalette = ");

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

function builtinThemeNames(name: string): string[] {
  return name
    .split(",")
    .map((entry) => entry.replace(/^\s*(dark|light):\s*/, "").trim())
    .filter((entry) => entry.length > 0);
}

/**
 * Writes the custom colors of a theme to a Ghostty theme file that Rex can import. Rex imports
 * Ghostty theme files, so this file bridges the custom Ghostty colors to Rex.
 */
function writeCustomGhosttyTheme(theme: GhosttyTheme): string {
  assert.ok(theme.theme.type === "custom", "expected a custom Ghostty theme");
  const {
    background,
    foreground,
    cursorColor,
    cursorText,
    selectionBackground,
    selectionForeground,
    palette,
  } = theme.theme;
  const contents = [
    `background = ${background}`,
    `foreground = ${foreground}`,
    `cursor-color = ${cursorColor}`,
    `cursor-text = ${cursorText}`,
    `selection-background = ${selectionBackground}`,
    `selection-foreground = ${selectionForeground}`,
    ...palette.map((color, index) => `palette = ${index}=${color}`),
    "",
  ].join("\n");

  const themePath = path.join(os.tmpdir(), "theme-picker-ghostty-theme");
  fs.writeFileSync(themePath, contents);
  return themePath;
}

function rexThemePaths(theme: GhosttyTheme): string[] {
  if (theme.theme.type === "custom") return [writeCustomGhosttyTheme(theme)];

  return builtinThemeNames(theme.theme.name)
    .map(findGhosttyTheme)
    .filter((themePath): themePath is string => themePath !== undefined);
}

/**
 * Creates an ApplicationThemeWriter for Rex. Rex imports Ghostty theme files, so this writer
 * imports the Ghostty theme and writes the font settings to the Rex preferences.
 */
function rexThemeWriter(logger: Logger, theme: GhosttyTheme) {
  return {
    name: "Rex",
    apply: () => {
      for (const themePath of rexThemePaths(theme)) {
        runCommand(logger, "rex", [
          "--autostart=false",
          "do",
          "client.theme.import",
          `path=${themePath}`,
        ]);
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
 */
function neovimReloadScript(themePath: string): string {
  return `(function()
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
