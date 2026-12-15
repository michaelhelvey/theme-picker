export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      type: "builtin",
      name: "dark:Catppuccin Mocha,light:Catppuccin Latte",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: cattpuccin (Catppuccin Mocha / Catppuccin Latte)
-- Managed by theme-picker. Do not edit manually.
--
-- The theme follows 'background'. Before Neovim loads the config, it asks the terminal for its
-- background color (OSC 11). Ghostty follows the macOS appearance, thus 'background' is correct at
-- startup. Dark uses Catppuccin Mocha. Light uses Catppuccin Latte. If 'background' changes later,
-- the theme loads again.
return {
  {
    'catppuccin/nvim',
    name = 'catppuccin',
    lazy = false,
    priority = 1000,
    config = function()
      require('catppuccin').setup({
        flavour = 'auto',
        background = { light = 'latte', dark = 'mocha' },
      })

      local function load()
        vim.cmd.colorscheme(vim.o.background == 'light' and 'catppuccin-latte' or 'catppuccin-mocha')
        if package.loaded.lualine then
          require('lualine').setup({ options = { theme = 'auto' } })
        end
      end

      load()
      vim.api.nvim_create_autocmd('OptionSet', { pattern = 'background', nested = true, callback = load })
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      require('lualine').setup({ options = { theme = 'auto' } })
    end,
  },
}`,
  },
};
