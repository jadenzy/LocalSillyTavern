import { looks } from './extensions/jiangting-reader/palettes.js';

export const readerPalettes = looks;

/**
 * Resolve saved names against the reader's own palette list. Old SillyTavern
 * themes fall back to 晴川. Only fetch the artwork for the selected palette.
 * @param {string} name Saved palette name
 */
export async function loadReaderPalette(name) {
    const palette = looks.find(item => item.name === name) ?? looks[0];
    const url = new URL(`./extensions/jiangting-reader/themes/${palette.id}.json`, import.meta.url);
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`无法加载书房配色「${palette.title}」 (${response.status})`);
    }
    const { name: theme, custom_css: css, ...defaults } = await response.json();
    if (theme !== palette.name || !css?.includes(`--jt-edition: ${palette.id};`)) {
        throw new Error(`书房配色「${palette.title}」文件无效`);
    }
    return { theme, css, defaults };
}

/**
 * Keep the bundled artwork out of settings.json and preserve personal tweaks
 * when reloading the same palette.
 * @param {object} saved User preferences
 * @param {Awaited<ReturnType<typeof loadReaderPalette>>} palette Reader palette
 */
export function getReaderSettings(saved, { theme, css, defaults }) {
    if (saved?.theme !== theme) {
        return { ...saved, ...defaults, theme, custom_css: '' };
    }
    const custom_css = saved.custom_css?.startsWith(css) ? saved.custom_css.slice(css.length) : saved.custom_css;
    return { ...defaults, ...saved, custom_css: custom_css ?? '' };
}
