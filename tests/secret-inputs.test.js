import { describe, test, expect } from '@jest/globals';
import fs from 'node:fs';

const indexHtml = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const inputTags = indexHtml.match(/<input\b[^>]*>/gi) ?? [];

function getInputById(id) {
    return inputTags.find(tag => tag.includes(`id="${id}"`));
}

describe('custom chat connection', () => {
    test('keeps the custom API key out of password manager form detection', () => {
        const input = getInputById('api_key_custom');
        expect(input).toContain('type="text"');
        expect(input).toContain('autocomplete="off"');
        expect(input).not.toMatch(/\sform=/i);
        expect(indexHtml).toContain('data-key="api_key_custom"');
    });

    test('only offers custom chat completion, including in a new account', () => {
        const defaults = JSON.parse(fs.readFileSync(new URL('../default/content/settings.json', import.meta.url), 'utf8'));
        expect(defaults.main_api).toBe('openai');
        expect(defaults.oai_settings.chat_completion_source).toBe('custom');
        const panel = indexHtml.slice(indexHtml.indexOf('id="rm_api_block"'), indexHtml.indexOf('id="advanced-formatting-button"'));
        expect(panel.match(/<form\b[^>]*>/g)).toEqual([expect.stringContaining('id="custom_form"')]);
        expect(panel).not.toMatch(/id="(?:openai_proxy_access_key|api_key_azure_openai|api_key_openai)"/);
        expect(indexHtml).not.toMatch(/data-cc-null|advanced-formatting-cc-notice/);
    });

    for (const setting of ['temp', 'freq_pen', 'repetition_penalty', 'pres_pen', 'min_p', 'top_k']) {
        test(`pairs ${setting} with an editable number field`, () => {
            const slider = getInputById(setting + '_openai');
            const counter = getInputById(setting + '_counter_openai');
            expect(slider).toContain('type="range"');
            expect(counter).toContain('type="number"');
            expect(counter).toContain('data-for="' + setting + '_openai"');
            for (const attr of ['min', 'max', 'step']) {
                const value = slider.match(new RegExp(attr + '="[^"]+"'))[0];
                expect(counter).toContain(value);
            }
        });
    }
});
