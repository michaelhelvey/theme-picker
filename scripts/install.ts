import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BLOCK_START = "# >>> theme-picker >>>";
const BLOCK_END = "# <<< theme-picker <<<";

const repoRoot = path.resolve(import.meta.dirname, "..");
const entryPoint = path.join(repoRoot, "src", "index.ts");
const zshrcPath = path.join(process.env.ZDOTDIR ?? os.homedir(), ".zshrc");

/**
 * Quotes a value for a double-quoted shell string.
 */
function shellQuote(value: string): string {
  return `"${value
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"')
    .replaceAll("$", "\\$")
    .replaceAll("`", "\\`")}"`;
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Removes a previous `theme` function or alias, including a comment block directly above it.
 */
function removeLegacyTheme(content: string): string {
  return content
    .replace(/^(?:#[^\n]*\n)*(?:function\s+)?theme\s*\(\)\s*\{[\s\S]*?^\}\n?/m, "")
    .replace(/^alias\s+theme=.*\n?/m, "");
}

/**
 * Removes the managed `theme` command block from a zshrc file.
 */
function removeBlock(content: string): string {
  const pattern = new RegExp(
    `${escapeRegExp(BLOCK_START)}[\\s\\S]*?${escapeRegExp(BLOCK_END)}\\n?`,
  );
  return content.replace(pattern, "");
}

/**
 * Adds the `theme` command block to a zshrc file.
 */
function installBlock(content: string, block: string): string {
  return `${content.trimEnd()}\n\n${block}\n`;
}

const block = [
  BLOCK_START,
  "theme() {",
  `  bun run ${shellQuote(entryPoint)} "$@"`,
  "}",
  BLOCK_END,
].join("\n");

const existing = fs.existsSync(zshrcPath) ? fs.readFileSync(zshrcPath, "utf8") : "";
const cleaned = removeLegacyTheme(removeBlock(existing));
fs.writeFileSync(zshrcPath, installBlock(cleaned, block));

console.log(`Installed the 'theme' command in ${zshrcPath}`);
console.log(`Open a new shell, or run: source ${shellQuote(zshrcPath)}`);
