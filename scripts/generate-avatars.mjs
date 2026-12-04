// Writes the demo avatars: plain illustrated figures for fictional people, not photographs.
// Run with: node scripts/generate-avatars.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const BACKGROUNDS = ["#e9e4d8", "#cfe3dc", "#d6dcef", "#f3d9b1", "#e8cfe0", "#c9d7e8"];
const SHIRTS = ["#161d26", "#2f4858", "#7a3e2c", "#3f6b4f", "#5b4b8a", "#b3412a"];
const SKIN = ["#f1c6a5", "#d9a57f", "#b77b57", "#8d5a3b", "#f6d7bd"];
const HAIR = ["#2b211c", "#5a3b25", "#15110e", "#9a6a3e", "#7d7f86"];
const STYLES = ["short", "long", "bun", "crop"];

const people = [
  "lucia", "andres", "javier", "pablo", "hugo", "diego",
  "irene", "carmen", "marta", "elena", "sergio", "laura",
];

function svg(index) {
  const bg = BACKGROUNDS[index % BACKGROUNDS.length];
  const shirt = SHIRTS[(index * 5) % SHIRTS.length];
  const skin = SKIN[(index * 3) % SKIN.length];
  const hair = HAIR[(index * 2) % HAIR.length];
  const style = STYLES[index % STYLES.length];
  const back = style === "long" ? `<path d="M29 44 C29 22 67 22 67 44 L69 72 L27 72 Z" fill="${hair}"/>` : "";
  const top =
    style === "bun"
      ? `<circle cx="48" cy="20" r="8" fill="${hair}"/><path d="M31 42 C31 26 65 26 65 42 C60 33 55 30 48 30 C41 30 36 33 31 42 Z" fill="${hair}"/>`
      : style === "crop"
        ? `<path d="M31 40 C31 25 65 25 65 40 C60 32 54 29 48 29 C42 29 36 32 31 40 Z" fill="${hair}"/>`
        : `<path d="M30 42 C29 24 67 24 66 42 C62 31 55 27 48 27 C41 27 34 31 30 42 Z" fill="${hair}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" role="img" aria-label="Avatar ilustrado">
<rect width="96" height="96" fill="${bg}"/>
${back}
<path d="M15 96 C15 72 30 63 48 63 C66 63 81 72 81 96 Z" fill="${shirt}"/>
<rect x="42" y="52" width="12" height="16" rx="4" fill="${skin}"/>
<ellipse cx="48" cy="42" rx="17" ry="19" fill="${skin}"/>
${top}
<circle cx="42" cy="44" r="1.8" fill="#161d26"/>
<circle cx="54" cy="44" r="1.8" fill="#161d26"/>
</svg>
`;
}

const dir = join(process.cwd(), "public", "avatars");
mkdirSync(dir, { recursive: true });
people.forEach((key, index) => writeFileSync(join(dir, `${key}.svg`), svg(index)));
console.log(`wrote ${people.length} avatars to ${dir}`);
