const light = {
  bg: "#FFFFFF",
  card: "#FAF7F4",
  fg: "#2B241F",
  muted: "#6E6259",
  accent: "#DF8941",
  on: "#291B0F",
  accentText: "#99460E",
  summaryBg: "#FFF1E4",
  selected: "#FCE4CE",
  border: "#EDE4DB",
  dock: "#FFFFFF",
  heat: ["#FFF0E1", "#F5C395", "#A95218"],
  error: "#AD3535",
};

const dark = {
  bg: "#171513",
  card: "#24201D",
  fg: "#FAF6F1",
  muted: "#BDB1A7",
  accent: "#E69754",
  on: "#291B0F",
  accentText: "#FFB977",
  summaryBg: "#302319",
  selected: "#47301F",
  border: "#483C33",
  dock: "#27221E",
  heat: ["#37261A", "#604127", "#985024"],
  error: "#FF9999",
};

export const palette = (isDark) => (isDark ? dark : light);
