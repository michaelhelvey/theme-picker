export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      type: "builtin",
      name: "naysayer",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: naysayer (RostislavArts/naysayer.nvim)
-- Managed by theme-picker. Do not edit manually.
return {
  {
    'RostislavArts/naysayer.nvim',
    lazy = false,
    priority = 1000,
    config = function()
      vim.o.background = 'dark'
      vim.cmd([[colorscheme naysayer]])

      -- Naysayer is intended to be used without treesitter highlights.
      pcall(vim.cmd, 'TSDisable highlight')

      for _, buf in ipairs(vim.api.nvim_list_bufs()) do
        pcall(vim.treesitter.stop, buf)
      end

      vim.api.nvim_create_autocmd({ 'BufEnter', 'FileType' }, {
        group = vim.api.nvim_create_augroup('NaysayerDisableTreesitter', { clear = true }),
        callback = function(args)
          pcall(vim.treesitter.stop, args.buf)
        end,
      })
    end,
  },
}`,
  },
};
