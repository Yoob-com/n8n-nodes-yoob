// Offline tests: the n8n execution context and the Yoob API are faked.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Yoob } = require('../dist/nodes/Yoob/Yoob.node.js');
const { YoobApi } = require('../dist/credentials/YoobApi.credentials.js');

function context({ params, items = [{ json: {} }], binary, respond, continueOnFail = false }) {
	const calls = [];
	return {
		calls,
		getInputData: () => items,
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getCredentials: async () => ({ apiKey: 'test-key', baseUrl: 'https://tts-api.yoob.com/v1/' }),
		getNode: () => ({ name: 'Yoob', type: 'n8n-nodes-yoob.yoob', typeVersion: 1, parameters: {} }),
		continueOnFail: () => continueOnFail,
		helpers: {
			assertBinaryData: () => binary,
			getBinaryDataBuffer: async () => Buffer.from('RIFF....WAVE'),
			prepareBinaryData: async (buffer, fileName, mimeType) => ({
				data: buffer.toString('base64'),
				fileName,
				mimeType,
			}),
			httpRequestWithAuthentication: async function (credentialType, options) {
				calls.push({ credentialType, options });
				return respond(options);
			},
		},
	};
}

test('transcribe uploads the binary with model and options', async () => {
	const ctx = context({
		params: {
			operation: 'transcribe',
			binaryPropertyName: 'data',
			model: 'yoob-asr-turbo-v1',
			transcribeOptions: { language: 'en', vocabulary: 'Yoob', emotion: false },
		},
		binary: { mimeType: 'audio/wav', fileName: 'call.wav' },
		respond: () => ({ text: 'Hello there.', language: 'english', segments: [] }),
	});
	const [out] = await new Yoob().execute.call(ctx);
	assert.equal(out[0].json.text, 'Hello there.');
	const { credentialType, options } = ctx.calls[0];
	assert.equal(credentialType, 'yoobApi');
	assert.equal(options.method, 'POST');
	assert.equal(options.url, 'https://tts-api.yoob.com/v1/audio/transcriptions');
	const form = options.body;
	assert.equal(form.get('model'), 'yoob-asr-turbo-v1');
	assert.equal(form.get('response_format'), 'verbose_json');
	assert.equal(form.get('language'), 'en');
	assert.equal(form.get('vocabulary'), 'Yoob');
	assert.equal(form.get('emotion'), 'false');
	assert.equal(form.get('file').name, 'call.wav');
	assert.equal(form.get('file').type, 'audio/wav');
});

test('generate speech returns audio as binary', async () => {
	const ctx = context({
		params: {
			operation: 'speak',
			text: '[laughing] Hi!',
			voice: 'w1243',
			outputFormat: 'wav',
			outputBinaryPropertyName: 'audio',
			speakOptions: { instructions: 'warm', quality: 'fast' },
		},
		respond: () => new Uint8Array([82, 73, 70, 70]).buffer,
	});
	const [out] = await new Yoob().execute.call(ctx);
	assert.deepEqual(ctx.calls[0].options.body, {
		model: 'yoob-tts-1',
		voice: 'w1243',
		input: '[laughing] Hi!',
		response_format: 'wav',
		instructions: 'warm',
		quality: 'fast',
	});
	assert.equal(ctx.calls[0].options.encoding, 'arraybuffer');
	assert.equal(out[0].binary.audio.fileName, 'speech.wav');
	assert.equal(out[0].binary.audio.mimeType, 'audio/wav');
	assert.equal(Buffer.from(out[0].binary.audio.data, 'base64').toString(), 'RIFF');
});

test('list voices returns one item per voice', async () => {
	const ctx = context({
		params: { operation: 'listVoices' },
		respond: () => ({ data: [{ id: 'w1243' }, { id: 'w7' }] }),
	});
	const [out] = await new Yoob().execute.call(ctx);
	assert.deepEqual(
		out.map((o) => o.json.id),
		['w1243', 'w7'],
	);
});

test('empty text fails, and continueOnFail keeps going', async () => {
	const params = { operation: 'speak', text: '  ', voice: 'w1243', outputFormat: 'mp3' };
	await assert.rejects(
		new Yoob().execute.call(context({ params, respond: () => null })),
		/Text is empty/,
	);
	const [out] = await new Yoob().execute.call(
		context({ params, respond: () => null, continueOnFail: true }),
	);
	assert.match(out[0].json.error, /Text is empty/);
});

test('API errors become NodeApiError', async () => {
	const ctx = context({
		params: { operation: 'listVoices' },
		respond: () => {
			const err = new Error('Request failed with status code 401');
			err.httpCode = '401';
			throw err;
		},
	});
	await assert.rejects(new Yoob().execute.call(ctx), (e) => e.constructor.name === 'NodeApiError');
});

test('credential sends a bearer token and tests against /voices', () => {
	const cred = new YoobApi();
	assert.equal(cred.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}');
	assert.equal(cred.test.request.url, '/voices');
});
