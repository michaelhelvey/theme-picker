export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      type: "builtin",
      name: "dark:Carbonfox,light:Dayfox",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: carbonfox / dayfox (EdenEast/nightfox.nvim)
-- Managed by theme-picker. Do not edit manually.
--
-- The theme follows 'background'. Before Neovim loads the config, it asks the terminal for its
-- background color (OSC 11). The terminal follows the macOS appearance, thus 'background' is
-- correct at startup. Dark uses Carbonfox. Light uses Dayfox. If 'background' changes later, the
-- theme loads again.
local function current()
  return vim.o.background == 'light' and 'dayfox' or 'carbonfox'
end

return {
  {
    'EdenEast/nightfox.nvim',
    lazy = false,
    priority = 1000,
    config = function()
      local function load()
        vim.cmd.colorscheme(current())
        if package.loaded.lualine then
          require('lualine').setup({ options = { theme = current() } })
        end
      end

      load()
      vim.api.nvim_create_autocmd('OptionSet', {
        group = vim.api.nvim_create_augroup('theme-picker-colors', { clear = true }),
        pattern = 'background',
        nested = true,
        callback = load,
      })
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      require('lualine').setup({ options = { theme = current() } })
    end,
  },
}`,
  },
} satisfies import("../src/index.ts").Theme;
