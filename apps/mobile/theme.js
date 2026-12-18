import { FontDisplay } from "expo-font";

const light = {
  bg: "#F6F6F3",
  card: "#FFFFFF",
  fg: "#272925",
  muted: "#676B64",
  accent: "#ED843B",
  on: "#25190E",
  accentText: "#51634F",
  summaryBg: "#FFFFFF",
  selected: "#EEF1EB",
  border: "#E5E8E2",
  dock: "#FFFFFF",
  track: "#E8EBE6",
  macros: ["#718981", "#AA9982", "#8A93A6"],
  heat: ["#DFE8DD", "#B5C9B7", "#506C5B"],
  excess: "#D85755",
  error: "#A33039",
};
const dark = {
  bg: "#151715",
  card: "#222522",
  fg: "#F3F4EF",
  muted: "#B2B9AF",
  accent: "#F09453",
  on: "#25190E",
  accentText: "#B5CBB3",
  summaryBg: "#222522",
  selected: "#333A32",
  border: "#383D37",
  dock: "#242824",
  track: "#3A403A",
  macros: ["#93B4A7", "#CEB699", "#ACB9D2"],
  heat: ["#2F3D34", "#385344", "#496F57"],
  excess: "#F0807D",
  error: "#FF9999",
};
export const palette = (isDark) => (isDark ? dark : light);
export const fonts = {
  "DIN2014-Bold": { uri: require("./assets/fonts/DIN2014-Bold.ttf"), display: FontDisplay.SWAP },
  Manrope500: { uri: require("./assets/fonts/Manrope500.ttf"), display: FontDisplay.SWAP },
  Manrope600: { uri: require("./assets/fonts/Manrope600.ttf"), display: FontDisplay.SWAP },
  Manrope700: { uri: require("./assets/fonts/Manrope700.ttf"), display: FontDisplay.SWAP },
  Manrope800: { uri: require("./assets/fonts/Manrope800.ttf"), display: FontDisplay.SWAP },
};
