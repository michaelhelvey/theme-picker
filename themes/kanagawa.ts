const source = "kanagawa from rebelot/kanagawa.nvim";

const dragonPalette = {
  dragonWhite: "#EAF1EA",
  dragonAsh: "#7E887E",
  dragonGreen2: "#A5B794",
  dragonPink: "#BFAEC0",
  dragonOrange: "#D5AE95",
  dragonYellow: "#E4D2AA",
  dragonGray: "#C4C4B7",
  dragonBlue2: "#AAC1CC",
  dragonViolet: "#A5AEC3",
  dragonRed: "#E28F88",
  dragonAqua: "#ACC1BF",
  dragonGray2: "#BBB8B0",
  dragonTeal: "#B1BCD2",
  katanaGray: "#7C8888",
  oldWhite: "#F4ECBF",
  fujiWhite: "#FBF6D9",
  dragonGray3: "#959E9D",
  dragonBlack6: "#6B6967",
  samuraiRed: "#FE564B",
  springGreen: "#B7DA8C",
  roninYellow: "#FECA9E",
  dragonBlue: "#7EA0B0",
  waveAqua1: "#83B1A4",
  dragonGreen: "#A2C7A2",
  waveRed: "#FE8893",
  carpYellow: "#FFE6BA",
  springBlue: "#9CD3EA",
  springViolet1: "#AFA5C7",
  waveAqua2: "#99C5BC",
  dragonOrange2: "#D7A996",
} as const;

const lotusPalette = {
  lotusInk1: "#111020",
  lotusGray3: "#65645B",
  lotusGreen: "#344A10",
  lotusPink: "#701F40",
  lotusOrange: "#6D3802",
  lotusYellow: "#403A05",
  lotusBlue5: "#30246D",
  lotusBlue4: "#1A3464",
  lotusViolet4: "#351D53",
  lotusYellow2: "#4B3811",
  lotusRed: "#7B0023",
  lotusAqua: "#23423D",
  lotusTeal1: "#004B5F",
  lotusTeal2: "#214D75",
  lotusInk2: "#1B1840",
  lotusViolet2: "#403458",
  lotusViolet1: "#787484",
  lotusRed3: "#830007",
  lotusOrange2: "#7B4702",
  lotusTeal3: "#253F4B",
  lotusAqua2: "#20483E",
  lotusRed2: "#850118",
  lotusGreen2: "#2E4F1E",
} as const;

type Variant = {
  theme: "dragon" | "lotus";
  name: string;
  title: string;
  foreground: string;
  background: string;
  cursor: string;
  selection: string;
  colors: Readonly<Record<string, string>>;
  palette: readonly string[];
};

const dark: Variant = {
  theme: "dragon",
  name: "kanagawa-dragon-hc",
  title: "Kanagawa Dragon (high contrast)",
  foreground: dragonPalette.dragonWhite,
  background: "#181616",
  cursor: dragonPalette.dragonWhite,
  selection: "#223249",
  colors: dragonPalette,
  palette: [
    "#0D0C0C",
    dragonPalette.dragonRed,
    dragonPalette.dragonGreen2,
    dragonPalette.dragonYellow,
    dragonPalette.dragonBlue2,
    dragonPalette.dragonPink,
    dragonPalette.dragonAqua,
    dragonPalette.oldWhite,
    dragonPalette.dragonGray,
    dragonPalette.waveRed,
    dragonPalette.dragonGreen,
    dragonPalette.carpYellow,
    dragonPalette.springBlue,
    dragonPalette.springViolet1,
    dragonPalette.waveAqua2,
    dragonPalette.dragonWhite,
  ],
};

const light: Variant = {
  theme: "lotus",
  name: "kanagawa-lotus-hc",
  title: "Kanagawa Lotus (high contrast)",
  foreground: lotusPalette.lotusInk1,
  background: "#F2ECBC",
  cursor: lotusPalette.lotusInk1,
  selection: "#C9CBD1",
  colors: lotusPalette,
  palette: [
    lotusPalette.lotusInk1,
    lotusPalette.lotusRed,
    lotusPalette.lotusGreen,
    lotusPalette.lotusYellow,
    lotusPalette.lotusBlue4,
    lotusPalette.lotusPink,
    lotusPalette.lotusAqua,
    lotusPalette.lotusInk1,
    lotusPalette.lotusGray3,
    lotusPalette.lotusRed2,
    lotusPalette.lotusGreen2,
    lotusPalette.lotusYellow2,
    lotusPalette.lotusTeal2,
    lotusPalette.lotusViolet4,
    lotusPalette.lotusAqua2,
    lotusPalette.lotusInk2,
  ],
};

function ghosttyThemeFile(variant: Variant): string {
  return [
    `# ${variant.title}`,
    `# Based on ${source}. Managed by theme-picker.`,
    `foreground = ${variant.foreground}`,
    `background = ${variant.background}`,
    `selection-foreground = ${variant.foreground}`,
    `selection-background = ${variant.selection}`,
    `cursor-color = ${variant.cursor}`,
    `cursor-text = ${variant.background}`,
    ...variant.palette.map((color, index) => `palette = ${index}=${color}`),
    "",
  ].join("\n");
}

function luaPalette(): string {
  return Object.entries({ ...dark.colors, ...light.colors })
    .map(([name, color]) => `${name} = '${color}',`)
    .join("\n            ");
}

function luaTerminal(variant: Variant): string {
  return `${variant.theme} = { term = { ${variant.palette.map((color) => `'${color}'`).join(", ")} } },`;
}

const neovimColors = `-- Theme: kanagawa, high contrast (based on Kanagawa Dragon / Kanagawa Lotus from rebelot/kanagawa.nvim)
-- Managed by theme-picker. Do not edit manually.
--
-- The theme follows 'background'. Before Neovim loads the config, it asks the terminal for its
-- background color (OSC 11). Ghostty follows the macOS appearance, thus 'background' is correct at
-- startup. Dark uses Dragon. Light uses Lotus.
--
-- The palette entries replace the upstream kanagawa colors with the same name. Thus all syntax,
-- diagnostic, and UI colors that use them change. The terminal colors are the Ghostty palette.
-- kanagawa-wave also uses some of these names (for example fujiWhite), thus it also changes.
--
-- There is no OptionSet autocommand. When 'background' changes, Neovim loads g:colors_name
-- ('kanagawa') again. kanagawa keeps the setup() options, thus it loads these colors. This fires
-- ColorScheme one time.
return {
  {
    'rebelot/kanagawa.nvim',
    lazy = false,
    priority = 1000,
    config = function()
      require('kanagawa').setup({
        background = { dark = 'dragon', light = 'lotus' },
        colors = {
          palette = {
            ${luaPalette()}
          },
          theme = {
            ${luaTerminal(dark)}
            ${luaTerminal(light)}
          },
        },
      })
      vim.cmd.colorscheme('kanagawa')
    end,
  },
  {
    'nvim-lualine/lualine.nvim',
    config = function()
      require('lualine').setup({ options = { theme = 'kanagawa' } })
    end,
  },
}`;

export default {
  ghostty: {
    font: {
      fontFamily: "MonoLisaCode",
      fontThicken: true,
      fontSize: 13,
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
};
