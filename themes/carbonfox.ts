export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      type: "builtin",
      name: "Carbonfox",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: carbonfox (EdenEast/nightfox.nvim)
-- Managed by theme-picker. Do not edit manually.
return {
  {
    'EdenEast/nightfox.nvim',
    lazy = false,
    priority = 1000,
    config = function()
      vim.o.background = 'dark'
      vim.cmd.colorscheme('carbonfox')
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      require('lualine').setup({ options = { theme = 'carbonfox' } })
    end,
  },
}`,
  },
};
