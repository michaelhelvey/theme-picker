# theme

Simple CLI for rapidly changing my terminal and text editor themes.

## Getting Started

- `bun install`
- `bun setup` -- adds an entry to your `.zshrc`. If you wish to use the script some other way, or
  from a different shell, adapt `./scripts/install.ts` to your needs.

Then reload your shell. `theme` should be available. For example, `theme tsoding` applies
`./themes/tsoding.ts`. Run `theme -h` for help, and any command with a `-v` argument for (slightly)
more verbose logging output.

## Creating a custom theme

Add new themes as Typescript modules in `./themes`. Ghostty themes apply to both Ghostty and Rex
terminal emulators. Neovim themes apply to a target file that is expected to be loaded into your
`lazy` neovim configuration.
