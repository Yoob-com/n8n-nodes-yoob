// Live test against the Yoob API through the node. Skipped unless YOOB_API_KEY is set.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Yoob } = require('../dist/nodes/Yoob/Yoob.node.js');

const key = process.env.YOOB_API_KEY;
const base = 'https://tts-api.yoob.com/v1';

function liveContext(params, bin) {
	let stored = bin;
	return {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getCredentials: async () => ({ apiKey: key, baseUrl: base }),
		getNode: () => ({ name: 'Yoob', type: 'n8n-nodes-yoob.yoob', typeVersion: 1, parameters: {} }),
		continueOnFail: () => false,
		helpers: {
			assertBinaryData: () => ({ mimeType: 'audio/wav', fileName: 'fox.wav' }),
			getBinaryDataBuffer: async () => stored,
			prepareBinaryData: async (buffer, fileName, mimeType) => {
				stored = buffer;
				return { data: buffer.toString('base64'), fileName, mimeType };
			},
			httpRequestWithAuthentication: async (_type, o) => {
				const headers = { Authorization: `Bearer ${key}` };
				let body = o.body;
				if (body && !(body instanceof FormData)) {
					headers['Content-Type'] = 'application/json';
					body = JSON.stringify(body);
				}
				const res = await fetch(o.url, { method: o.method, headers, body });
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				return o.encoding === 'arraybuffer' ? res.arrayBuffer() : res.json();
			},
		},
		get stored() {
			return stored;
		},
	};
}

test('speak, then transcribe with both models', { skip: !key && 'YOOB_API_KEY not set' }, async () => {
	const speak = liveContext({
		operation: 'speak',
		text: 'The quick brown fox jumps over the lazy dog.',
		voice: 'w1243',
		outputFormat: 'wav',
		outputBinaryPropertyName: 'data',
	});
	await new Yoob().execute.call(speak);
	for (const model of ['yoob-asr-turbo-v1', 'yoob-asr-pro-v1']) {
		const ctx = liveContext(
			{ operation: 'transcribe', binaryPropertyName: 'data', model, transcribeOptions: { language: 'en' } },
			speak.stored,
		);
		const [out] = await new Yoob().execute.call(ctx);
		assert.match(out[0].json.text.toLowerCase(), /fox/);
	}
});
