export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
    },
    theme: {
      /* options: builtin | custom */
      type: "builtin",
      /* options: dark:<name>,light:<name> */
      name: "Gruber Darker",
    },
  },
  neovim: {
    target: "~/.config/nvim/lua/custom/colors.lua",
    code: `-- Theme: tsoding (Gruber Darker)
-- Managed by theme-picker. Do not edit manually.
return {
	{
		"blazkowolf/gruber-darker.nvim",
		lazy = false,
		priority = 1000,
		config = function()
			require("gruber-darker").setup({
				bold = true,
				italic = {
					strings = true,
					comments = true,
					operators = false,
				},
			})
			vim.o.background = "dark"
			vim.cmd.colorscheme("gruber-darker")
		end,
	},
}`,
  },
};
