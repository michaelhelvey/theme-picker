export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      type: "builtin",
      name: "jonhoo",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: jonhoo (Gruvbox Dark Hard)
-- Managed by theme-picker. Do not edit manually.
return {
  {
    'wincent/base16-nvim',
    lazy = false,
    priority = 1000,
    config = function()
      vim.cmd([[colorscheme base16-gruvbox-dark-hard]])
      vim.o.background = 'dark'
      vim.cmd([[hi Normal ctermbg=NONE]])
    end,
  },
  {
    'itchyny/lightline.vim',
    lazy = false,
    config = function()
      vim.o.showmode = false
      vim.g.lightline = {
        enable = { statusline = 1, tabline = 0 },
        active = {
          left = {
            { 'mode',     'paste' },
            { 'readonly', 'filename', 'modified' },
          },
          right = {
            { 'lineinfo' },
            { 'percent' },
            { 'fileencoding', 'filetype' },
          },
        },
        component_function = {
          filename = 'LightlineFilename',
        },
      }
      function LightlineFilenameInLua(opts)
        if vim.fn.expand('%:t') == '' then
          return '[No Name]'
        else
          return vim.fn.getreg('%')
        end
      end

      -- https://github.com/itchyny/lightline.vim/issues/657
      vim.api.nvim_exec(
        [[
        function! g:LightlineFilename()
            return v:lua.LightlineFilenameInLua()
        endfunction
        ]],
        true
      )
    end,
  },
}`,
  },
};
