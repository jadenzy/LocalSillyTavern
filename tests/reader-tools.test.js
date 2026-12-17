import { describe, expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { drawers, normalize } from '../public/scripts/extensions/jiangting-reader/state.js';
import { catalog, recipe } from '../public/scripts/extensions/jiangting-reader/presets.js';
import { glyphs, titles } from '../public/scripts/extensions/jiangting-reader/ui.js';
import { readerPalettes } from '../public/scripts/reader-theme.js';

describe('江汀书房 tools', () => {
    test('old preferences and presets cannot bring back the last-line preview', () => {
        expect(normalize({ hints: true })).not.toHaveProperty('hints');
        expect(normalize({ hints: true, shortcuts: 'always' }, false)).toEqual({ shortcuts: 'always' });
        for (const item of catalog) {
            expect(recipe(item, false)).not.toHaveProperty('hints');
        }
    });

    test('the writing tools stay visible, also for saved settings and presets', () => {
        expect(normalize().shortcuts).toBe('always');
        expect(normalize({ shortcuts: 'typing' }).shortcuts).toBe('always');
        expect(normalize({ shortcuts: 'typing' }, false)).toEqual({ shortcuts: 'always' });
        expect(normalize({ shortcuts: 'off' }).shortcuts).toBe('off');
        for (const item of catalog) {
            expect(recipe(item, false).shortcuts).toBe('always');
        }
    });

    test('the toolbar order keeps pinned drawers and drops unknown entries', () => {
        const order = ['stworld', 'reading', 'stai', 'unknown', 'stworld', 'bar'];
        expect(normalize({ order }).order).toEqual(['stworld', 'reading', 'stai', 'bar']);
        expect(normalize({ order: ['stchar'] }).order).toEqual(['stchar', 'reading', 'bar']);
    });

    test('every drawer entry points at a drawer in the page', () => {
        const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
        for (const id of Object.values(drawers)) {
            expect(html).toContain(`<div id="${id}" class="drawer">`);
        }
    });

    for (const { id, name } of readerPalettes) {
        test(`the toolbar uses the same names as the top bar in ${name}`, () => {
            const theme = new URL(`../public/scripts/extensions/jiangting-reader/themes/${id}.json`, import.meta.url);
            const css = JSON.parse(readFileSync(theme, 'utf8')).custom_css;
            for (const [key, element] of Object.entries(drawers)) {
                const rule = css.split('\n').find(line => line.startsWith(`#${element} { --jt-symbol:`));
                expect(titles[key]).toBe(rule.match(/--jt-label: "([^"]+)"/)[1]);
                expect(glyphs[key]).toBeTruthy();
            }
        });
    }
});
