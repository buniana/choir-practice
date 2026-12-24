// The fonts are hosted by us, not Google Fonts, which is slow or blocked in China.
// Each file holds a slice of the characters, so a page only loads what it shows.
import chinese from "@fontsource-variable/noto-sans-sc/index.css?raw";
import latin from "@fontsource-variable/instrument-sans/index.css?raw";
// Both fonts get the same ascent and descent, so text sits in the middle of a button.
const even = "ascent-override:96.5%;descent-override:23.5%;line-gap-override:0%;";
const face = (css, name, folder) =>
  css
    .replace(/font-family:[^;]+;/g, `font-family:"${name}";${even}`)
    .replace(/url\(\.\/files\//g, `url(./fonts/${folder}/`);
export const fonts =
  face(chinese, "Room Chinese", "chinese") + face(latin, "Room Latin", "latin");
