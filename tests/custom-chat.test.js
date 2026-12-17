import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals';
import express from 'express';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { setConfigFilePath } from '../src/util.js';

const upstream = jest.fn(async () => ({ ok: true, json: async () => ({ choices: [] }) }));
jest.unstable_mockModule('node-fetch', () => ({ default: upstream }));
jest.unstable_mockModule('../src/endpoints/secrets.js', () => ({ readSecret: jest.fn(), SECRET_KEYS: {} }));
jest.unstable_mockModule('../src/users.js', () => ({ getCookieSecret: jest.fn() }));
jest.unstable_mockModule('../src/endpoints/google.js', () => ({ getVertexAIAuth: jest.fn(), getProjectIdFromServiceAccount: jest.fn() }));
jest.unstable_mockModule('../src/endpoints/tokenizers.js', () => ({
    getTokenizerModel: jest.fn(),
    getSentencepiceTokenizer: jest.fn(),
    getTiktokenTokenizer: jest.fn(),
    getWebTokenizer: jest.fn(),
    sentencepieceTokenizers: {},
    webTokenizers: {},
    TEXT_COMPLETION_MODELS: [],
}));

describe('custom chat completion requests', () => {
    let server;

    beforeAll(async () => {
        setConfigFilePath(fileURLToPath(new URL('../default/config.yaml', import.meta.url)));
        const { router } = await import('../src/endpoints/backends/chat-completions.js');
        const app = express();
        app.use(express.json());
        app.use((req, res, next) => {
            req.user = { directories: {} };
            next();
        });
        app.use(router);
        server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
    });

    afterAll(async () => {
        if (server) await new Promise(resolve => server.close(resolve));
    });

    async function sendRequest(params) {
        upstream.mockClear();
        const response = await fetch(`http://127.0.0.1:${server.address().port}/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_completion_source: 'custom',
                custom_url: 'https://example.invalid/v1',
                model: 'local-model',
                messages: [{ role: 'user', content: 'Test' }],
                ...params,
            }),
        });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ choices: [] });
        expect(upstream).toHaveBeenCalledTimes(1);
        return JSON.parse(upstream.mock.calls[0][1].body);
    }

    test('passes the sampling values to the custom model', async () => {
        const params = { temperature: 0.7, frequency_penalty: -0.25, presence_penalty: 0.3, min_p: 0.045, top_k: 40 };
        expect(await sendRequest(params)).toMatchObject(params);
    });

    test.each(['low', 'medium', 'high'])('passes reasoning_effort=%s alongside temperature for an arbitrary custom model', async effort => {
        const params = { temperature: 0.65, reasoning_effort: effort };
        expect(await sendRequest({ ...params, include_reasoning: false })).toMatchObject(params);
    });

    test('allows overriding or excluding reasoning_effort through custom request parameters', async () => {
        const params = { model: 'koboldcpp/local-model', reasoning_effort: 'low' };
        expect(await sendRequest({ ...params, custom_include_body: 'reasoning_effort: high' })).toHaveProperty('reasoning_effort', 'high');
        expect(await sendRequest({ ...params, custom_exclude_body: '- reasoning_effort' })).not.toHaveProperty('reasoning_effort');
    });

    test('sends the repetition penalty under both names used by local servers', async () => {
        const body = await sendRequest({ repetition_penalty: 1.15 });
        expect(body).toMatchObject({ repetition_penalty: 1.15, repeat_penalty: 1.15 });
    });

    test('does not add unsupported samplers when omitted', async () => {
        const body = await sendRequest({ frequency_penalty: 0 });
        expect(body.frequency_penalty).toBe(0);
        expect(body).not.toHaveProperty('reasoning_effort');
        expect(body).not.toHaveProperty('min_p');
        expect(body).not.toHaveProperty('top_k');
        expect(body).not.toHaveProperty('repetition_penalty');
        expect(body).not.toHaveProperty('repeat_penalty');
    });

    test('honors explicit custom parameter overrides and exclusions', async () => {
        const body = await sendRequest({ min_p: 0.02, top_k: 50, custom_include_body: 'min_p: 0.1', custom_exclude_body: '- top_k' });
        expect(body.min_p).toBe(0.1);
        expect(body).not.toHaveProperty('top_k');
    });

    /**
     * Runs the status check against the given upstream replies.
     * @param {(Response|Error)[]} replies Replies in the order of the requests
     */
    async function checkStatus(...replies) {
        upstream.mockClear();
        for (const reply of replies) {
            upstream.mockImplementationOnce(async () => {
                if (reply instanceof Error) throw reply;
                return reply;
            });
        }
        const response = await fetch(`http://127.0.0.1:${server.address().port}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_completion_source: 'custom', custom_url: 'https://example.invalid/v1', model: 'local-model' }),
        });
        expect(response.status).toBe(200);
        expect(upstream).toHaveBeenCalledTimes(replies.length);
        return response.json();
    }

    test('status check returns the models of a working API', async () => {
        expect(await checkStatus(Response.json({ data: [{ id: 'a' }] }))).toEqual({ data: [{ id: 'a' }] });
        expect(upstream.mock.calls[0][0]).toBe('https://example.invalid/v1/models');
    });

    test('status check reports why the API is not usable', async () => {
        const reply = status => Response.json({ error: 'failed' }, { status });
        expect(await checkStatus(new Error('ECONNREFUSED'))).toEqual({ error: true, reason: 'unreachable' });
        expect(await checkStatus(reply(401))).toEqual({ error: true, reason: 'unauthorized' });
        expect(await checkStatus(reply(503))).toEqual({ error: true, reason: 'loading' });
        expect(await checkStatus(reply(500))).toEqual({ error: true, reason: 'http_error' });
        expect(await checkStatus(new Response('<html></html>'))).toEqual({ error: true, reason: 'not_api' });
        expect(await checkStatus(reply(404), reply(404))).toEqual({ error: true, reason: 'not_api' });
    });

    test('status check accepts an API without a model list', async () => {
        const missing = Response.json({}, { status: 404 });
        expect(await checkStatus(missing, Response.json({ error: 'messages is empty' }, { status: 400 }))).toEqual({ data: [] });
        expect(upstream.mock.calls[1][0]).toBe('https://example.invalid/v1/chat/completions');
        expect(JSON.parse(upstream.mock.calls[1][1].body).messages).toEqual([]);
    });
});
