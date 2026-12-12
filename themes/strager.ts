type Variant = {
  name: string;
  title: string;
  colors: {
    background: string;
    foreground: string;
    comment: string;
    orange: string;
    yellow: string;
    teal: string;
    red: string;
    green: string;
    selection: string;
    status: string;
    subtle: string;
    panel: string;
  };
  palette: readonly string[];
};

const dark: Variant = {
  name: "strager-dark",
  title: "strager dark (high contrast, based on Solarized Dark)",
  colors: {
    background: "#03141a",
    foreground: "#e8eff0",
    comment: "#9aabaf",
    orange: "#ff8f5a",
    yellow: "#e3d75a",
    teal: "#5fe0d2",
    red: "#ff6b6b",
    green: "#c4ea7a",
    selection: "#1d4a58",
    status: "#0e3a47",
    subtle: "#6a8a92",
    panel: "#0a2630",
  },
  palette: [
    "#0b2a33",
    "#ff6b6b",
    "#a8d65a",
    "#e3d75a",
    "#6cb4ff",
    "#e08cd8",
    "#5fe0d2",
    "#c8d2d4",
    "#6a8a92",
    "#ff9a9a",
    "#c4ea7a",
    "#f0e67a",
    "#95c8ff",
    "#f0b0ea",
    "#8ff0e4",
    "#ffffff",
  ],
};

const light: Variant = {
  name: "strager-light",
  title: "strager light (high contrast, based on Solarized Light)",
  colors: {
    background: "#fdf6e3",
    foreground: "#00212b",
    comment: "#4a5d63",
    orange: "#a33c0c",
    yellow: "#755800",
    teal: "#0a6660",
    red: "#b01e1b",
    green: "#4f5c00",
    selection: "#e2d6b2",
    status: "#e8dcb8",
    subtle: "#627377",
    panel: "#f3ead0",
  },
  palette: [
    "#00212b",
    "#b01e1b",
    "#4f5c00",
    "#755800",
    "#1a5b94",
    "#9c1f63",
    "#0a6660",
    "#2f4a52",
    "#4a5d63",
    "#c22a26",
    "#5f6e00",
    "#8a6800",
    "#2268a8",
    "#b0286f",
    "#0d7870",
    "#5d7378",
  ],
};

function ghosttyThemeFile(variant: Variant): string {
  const { colors } = variant;
  return [
    `# ${variant.title}`,
    "# Managed by theme-picker.",
    `background = ${colors.background}`,
    `foreground = ${colors.foreground}`,
    `cursor-color = ${colors.foreground}`,
    `cursor-text = ${colors.background}`,
    `selection-background = ${colors.selection}`,
    `selection-foreground = ${colors.foreground}`,
    ...variant.palette.map((color, index) => `palette = ${index}=${color}`),
    "",
  ].join("\n");
}

function luaVariant(variant: Variant): string {
  const fields = Object.entries(variant.colors).map(([key, color]) => `${key} = '${color}'`);
  return `{ ${fields.join(", ")} }`;
}

const neovimColors = `-- Theme: strager, high contrast (based on Solarized Dark and Solarized Light)
-- Managed by theme-picker. Do not edit manually.
--
-- The theme follows 'background'. If 'background' changes later, the theme loads again.
local variants = {
  dark = ${luaVariant(dark)},
  light = ${luaVariant(light)},
}

local function lualine_theme(c)
  return {
    normal = {
      a = { fg = c.background, bg = c.yellow, gui = 'bold' },
      b = { fg = c.foreground, bg = c.status },
      c = { fg = c.foreground, bg = c.panel },
    },
    insert = { a = { fg = c.background, bg = c.teal, gui = 'bold' } },
    visual = { a = { fg = c.background, bg = c.orange, gui = 'bold' } },
    replace = { a = { fg = c.background, bg = c.red, gui = 'bold' } },
    inactive = { c = { fg = c.comment, bg = c.panel } },
  }
end

local function current()
  return variants[vim.o.background] or variants.dark
end

return {
  {
    dir = '.',
    lazy = false,
    priority = 1000,
    config = function()
      local function load()
        local c = current()
        vim.cmd([[highlight clear]])
        vim.o.termguicolors = true
        vim.g.colors_name = 'strager'

        local bg, fg, comment = c.background, c.foreground, c.comment
        local orange, yellow, teal, red = c.orange, c.yellow, c.teal, c.red
        local selection, status, subtle, panel = c.selection, c.status, c.subtle, c.panel

        local groups = {
          Normal = { fg = fg, bg = bg },
          NormalFloat = { fg = fg, bg = panel },
          FloatBorder = { fg = subtle, bg = panel },
          Comment = { fg = comment },
          Visual = { bg = selection },
          Cursor = { fg = bg, bg = fg },
          CursorLine = { bg = panel },
          CursorLineNr = { fg = yellow },
          LineNr = { fg = subtle },
          SignColumn = { bg = bg },
          StatusLine = { fg = fg, bg = status },
          StatusLineNC = { fg = comment, bg = panel },
          WinSeparator = { fg = status },
          VertSplit = { fg = status },
          Pmenu = { fg = fg, bg = panel },
          PmenuSel = { fg = bg, bg = yellow },
          PmenuSbar = { bg = panel },
          PmenuThumb = { bg = subtle },
          Search = { fg = bg, bg = yellow },
          IncSearch = { fg = bg, bg = orange },
          CurSearch = { fg = bg, bg = orange },
          MatchParen = { fg = yellow, bold = true, underline = true },
          TabLine = { fg = comment, bg = panel },
          TabLineSel = { fg = fg, bg = status },
          TabLineFill = { bg = panel },
          Directory = { fg = teal },
          Title = { fg = orange, bold = true },
          NonText = { fg = subtle },
          Whitespace = { fg = status },
          SpecialKey = { fg = subtle },
          Folded = { fg = comment, bg = panel },
          FoldColumn = { fg = subtle, bg = bg },
          DiffAdd = { fg = c.green },
          DiffChange = { fg = yellow },
          DiffDelete = { fg = red },
          DiffText = { fg = bg, bg = yellow },
          ErrorMsg = { fg = red, bold = true },
          WarningMsg = { fg = orange },
          ModeMsg = { fg = fg },
          MoreMsg = { fg = teal },
          Question = { fg = teal },
          WildMenu = { fg = bg, bg = yellow },
          SpellBad = { undercurl = true, sp = red },
          SpellCap = { undercurl = true, sp = yellow },
          DiagnosticError = { fg = red },
          DiagnosticWarn = { fg = orange },
          DiagnosticInfo = { fg = teal },
          DiagnosticHint = { fg = comment },
          DiagnosticUnderlineError = { undercurl = true, sp = red },
          DiagnosticUnderlineWarn = { undercurl = true, sp = orange },

          -- Syntax: few colors, like the original.
          Constant = { fg = teal },
          String = { fg = fg },
          Character = { fg = teal },
          Number = { fg = teal },
          Boolean = { fg = teal },
          Float = { fg = teal },
          Identifier = { fg = fg },
          Function = { fg = fg },
          Statement = { fg = yellow },
          Keyword = { fg = yellow },
          Conditional = { fg = yellow },
          Repeat = { fg = yellow },
          Operator = { fg = fg },
          Exception = { fg = yellow },
          PreProc = { fg = orange },
          Include = { fg = orange },
          Define = { fg = orange },
          Macro = { fg = orange },
          Type = { fg = yellow },
          StorageClass = { fg = yellow },
          Structure = { fg = orange },
          Special = { fg = fg },
          Delimiter = { fg = fg },
          Todo = { fg = bg, bg = yellow },
          Error = { fg = red },

          -- Treesitter
          ['@variable'] = { fg = fg },
          ['@variable.builtin'] = { fg = yellow },
          ['@function'] = { fg = fg },
          ['@function.builtin'] = { fg = fg },
          ['@keyword'] = { fg = yellow },
          ['@keyword.import'] = { fg = orange },
          ['@keyword.directive'] = { fg = orange },
          ['@module'] = { fg = fg },
          ['@string'] = { fg = fg },
          ['@type'] = { fg = yellow },
          ['@type.builtin'] = { fg = yellow },
          ['@comment'] = { fg = comment },
          ['@constant'] = { fg = fg },
          ['@constant.builtin'] = { fg = teal },
          ['@number'] = { fg = teal },
          ['@boolean'] = { fg = teal },
          ['@operator'] = { fg = fg },
          ['@punctuation'] = { fg = fg },
        }

        for group, opts in pairs(groups) do
          vim.api.nvim_set_hl(0, group, opts)
        end

        if package.loaded.lualine then
          require('lualine').setup({ options = { theme = lualine_theme(c) } })
        end
      end

      load()
      vim.api.nvim_create_autocmd('OptionSet', {
        group = vim.api.nvim_create_augroup('theme-picker-colors', { clear = true }),
        pattern = 'background',
        callback = load,
      })
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      require('lualine').setup({ options = { theme = lualine_theme(current()) } })
    end,
  },
}`;

export default {
  ghostty: {
    font: {
      fontFamily: "Comic Code Ligatures",
      fontSize: 15,
    },
    themeFiles: [
      {
        path: `~/.config/ghostty/themes/${dark.name}`,
        content: ghosttyThemeFile(dark),
      },
      {
        path: `~/.config/ghostty/themes/${light.name}`,
        content: ghosttyThemeFile(light),
      },
    ],
    theme: {
      type: "builtin",
      name: `dark:${dark.name},light:${light.name}`,
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: neovimColors,
  },
} satisfies import("../src/index.ts").Theme;
