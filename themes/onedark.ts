export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      type: "builtin",
      name: "dark:Atom One Dark,light:Atom One Light",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: onedark (One Dark / One Light)
-- Managed by theme-picker. Do not edit manually.
--
-- The theme follows 'background'. Before Neovim loads the config, it asks the terminal for its
-- background color (OSC 11). Ghostty follows the macOS appearance, thus 'background' is correct at
-- startup. Dark uses One Dark. Light uses One Light. If 'background' changes later, the theme loads
-- again.
return {
  {
    'navarasu/onedark.nvim',
    lazy = false,
    priority = 1000,
    config = function()
      local function load()
        local onedark = require('onedark')
        onedark.setup({ style = vim.o.background == 'light' and 'light' or 'dark' })
        onedark.load()
        if package.loaded.lualine then
          require('lualine').setup({ options = { theme = 'onedark' } })
        end
      end

      load()
      vim.api.nvim_create_autocmd('OptionSet', { pattern = 'background', nested = true, callback = load })
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      require('lualine').setup({ options = { theme = 'onedark' } })
    end,
  },
}`,
  },
};
