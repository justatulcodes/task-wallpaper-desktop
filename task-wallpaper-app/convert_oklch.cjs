const fs = require('fs');
const culori = require('culori');

const cssPath = './src/styles.css';
let css = fs.readFileSync(cssPath, 'utf8');

// Regex to match oklch(...) including with slashes for alpha
const regex = /oklch\(([^)]+)\)/g;

css = css.replace(regex, (match, contents) => {
    try {
        const color = culori.parse(`oklch(${contents})`);
        if (color) {
            const rgb = culori.converter('rgb')(color);
            const r = Math.round(rgb.r * 255);
            const g = Math.round(rgb.g * 255);
            const b = Math.round(rgb.b * 255);
            if (rgb.alpha !== undefined) {
                return `rgba(${r}, ${g}, ${b}, ${rgb.alpha})`;
            }
            return `rgb(${r}, ${g}, ${b})`;
        }
    } catch (e) {
        console.error("Failed to parse", match, e);
    }
    return match;
});

fs.writeFileSync(cssPath, css);
console.log('Converted oklch to rgb in styles.css');
