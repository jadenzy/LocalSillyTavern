import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { getReaderSettings, loadReaderPalette, readerPalettes } from '../public/scripts/reader-theme.js';

describe('江汀书房', () => {
    beforeEach(() => {
        jest.spyOn(global, 'fetch').mockImplementation(async url => new Response(readFileSync(url)));
    });

    afterEach(() => jest.restoreAllMocks());

    test('a new account starts with 晴川 and no other theme presets', async () => {
        const content = new URL('../default/content/', import.meta.url);
        const index = JSON.parse(readFileSync(new URL('index.json', content), 'utf8'));
        const { power_user } = JSON.parse(readFileSync(new URL('settings.json', content), 'utf8'));
        expect(index.some(item => item.type === 'theme')).toBe(false);
        expect(power_user.theme).toBe('江汀 · 晴川');
        const palette = await loadReaderPalette(power_user.theme);
        expect(getReaderSettings(power_user, palette)).toMatchObject(palette.defaults);
    });

    test('old themes migrate without requesting their files or retaining their styles', async () => {
        const saved = { theme: 'Dark Lite', custom_css: 'body { color: red }', auto_connect: true };
        const palette = await loadReaderPalette(saved.theme);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(palette.theme).toBe('江汀 · 晴川');
        expect(getReaderSettings(saved, palette)).toMatchObject({
            ...palette.defaults, theme: palette.theme, custom_css: '', auto_connect: true,
        });
    });

    test.each(readerPalettes)('$name loads its own offline artwork and retains user preferences', async ({ name, id }) => {
        const palette = await loadReaderPalette(name);
        expect(palette.theme).toBe(name);
        expect(palette.css).toContain(`--jt-edition: ${id};`);
        expect(palette.css).toContain('data:image/');
        expect(palette.css).not.toMatch(/@import|url\(['"]?https?:/i);
        const saved = { theme: name, font_scale: 1.2, chat_width: 72, custom_css: 'body { margin: 0 }' };
        expect(getReaderSettings(saved, palette)).toMatchObject(saved);
        expect(getReaderSettings({ ...saved, custom_css: palette.css }, palette).custom_css).toBe('');
    });
});
