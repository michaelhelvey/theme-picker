const colors = {
  background: "#03141a",
  foreground: "#e8eff0",
  comment: "#9aabaf",
  orange: "#ff8f5a",
  yellow: "#e3d75a",
  teal: "#5fe0d2",
  red: "#ff6b6b",
  selection: "#1d4a58",
  status: "#0e3a47",
  subtle: "#6a8a92",
  panel: "#0a2630",
};

export default {
  ghostty: {
    font: {
      fontFamily: "Comic Code Ligatures",
      fontSize: 15,
    },
    theme: {
      type: "custom",
      background: colors.background,
      foreground: colors.foreground,
      cursorColor: colors.foreground,
      cursorText: colors.background,
      selectionBackground: colors.selection,
      selectionForeground: colors.foreground,
      palette: [
        "#0b2a33",
        colors.red,
        "#a8d65a",
        colors.yellow,
        "#6cb4ff",
        "#e08cd8",
        colors.teal,
        "#c8d2d4",
        colors.subtle,
        "#ff9a9a",
        "#c4ea7a",
        "#f0e67a",
        "#95c8ff",
        "#f0b0ea",
        "#8ff0e4",
        "#ffffff",
      ],
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: strager (high-contrast take on strager's colors)
-- Managed by theme-picker. Do not edit manually.
return {
  {
    dir = '.',
    lazy = false,
    priority = 1000,
    config = function()
      vim.o.background = 'dark'
      vim.cmd([[highlight clear]])
      vim.o.termguicolors = true
      vim.g.colors_name = 'strager'

      local bg = '${colors.background}'
      local fg = '${colors.foreground}'
      local comment = '${colors.comment}'
      local orange = '${colors.orange}'
      local yellow = '${colors.yellow}'
      local teal = '${colors.teal}'
      local red = '${colors.red}'
      local selection = '${colors.selection}'
      local status = '${colors.status}'
      local subtle = '${colors.subtle}'
      local panel = '${colors.panel}'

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
        DiffAdd = { fg = '#c4ea7a' },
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
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      local normal = { a = { fg = '${colors.background}', bg = '${colors.yellow}', gui = 'bold' }, b = { fg = '${colors.foreground}', bg = '${colors.status}' }, c = { fg = '${colors.foreground}', bg = '${colors.panel}' } }
      require('lualine').setup({
        options = {
          theme = {
            normal = normal,
            insert = { a = { fg = '${colors.background}', bg = '${colors.teal}', gui = 'bold' } },
            visual = { a = { fg = '${colors.background}', bg = '${colors.orange}', gui = 'bold' } },
            replace = { a = { fg = '${colors.background}', bg = '${colors.red}', gui = 'bold' } },
            inactive = { c = { fg = '${colors.comment}', bg = '${colors.panel}' } },
          },
        },
      })
    end,
  },
}`,
  },
} satisfies import("../src/index.ts").Theme;
