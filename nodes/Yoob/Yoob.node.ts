import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

const AUDIO_MIME_TYPES: Record<string, string> = {
	mp3: 'audio/mpeg',
	wav: 'audio/wav',
	pcm: 'audio/L16',
	flac: 'audio/flac',
	opus: 'audio/ogg',
	aac: 'audio/aac',
};

export class Yoob implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yoob',
		name: 'yoob',
		icon: { light: 'file:yoob.svg', dark: 'file:yoob.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Transcribe audio and generate expressive speech with Yoob',
		defaults: { name: 'Yoob' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'yoobApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Transcribe',
						value: 'transcribe',
						description: 'Turn speech in an audio file into text',
						action: 'Transcribe audio',
					},
					{
						name: 'Generate Speech',
						value: 'speak',
						description: 'Turn text into expressive speech',
						action: 'Generate speech',
					},
					{
						name: 'List Voices',
						value: 'listVoices',
						description: 'List the built-in voices and your cloned voices',
						action: 'List voices',
					},
				],
				default: 'transcribe',
			},

			// Transcribe
			{
				displayName: 'Input Binary Field',
				name: 'binaryPropertyName',
				type: 'string',
				default: 'data',
				required: true,
				hint: 'The name of the input binary field that holds the audio file',
				displayOptions: { show: { operation: ['transcribe'] } },
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'options',
				options: [
					{
						name: 'Yoob ASR Pro V1',
						value: 'yoob-asr-pro-v1',
						description: 'Most accurate',
					},
					{
						name: 'Yoob ASR Turbo V1',
						value: 'yoob-asr-turbo-v1',
						description: 'Fastest',
					},
				],
				default: 'yoob-asr-pro-v1',
				displayOptions: { show: { operation: ['transcribe'] } },
			},
			{
				displayName: 'Options',
				name: 'transcribeOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: { show: { operation: ['transcribe'] } },
				options: [
					{
						displayName: 'Language',
						name: 'language',
						type: 'string',
						default: '',
						placeholder: 'en',
						description:
							'Spoken language as a code (de), a regional tag (de-DE) or an English name. Detected when empty.',
					},
					{
						displayName: 'Vocabulary',
						name: 'vocabulary',
						type: 'string',
						default: '',
						description: 'Words and names to favour, comma-separated',
					},
					{
						displayName: 'Emotion and Sound Tags',
						name: 'emotion',
						type: 'boolean',
						default: true,
						description:
							'Whether to return emotion, sounds such as laughs and sighs, and speaker traits per segment',
					},
				],
			},

			// Speak
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				required: true,
				description:
					'Text to speak. Inline tags such as [laughing], [sigh] or [whisper] ... [/whisper] are performed, not read out.',
				displayOptions: { show: { operation: ['speak'] } },
			},
			{
				displayName: 'Voice',
				name: 'voice',
				type: 'string',
				default: 'w1243',
				description: 'A voice ID. Use the List Voices operation to see built-in and cloned voices.',
				displayOptions: { show: { operation: ['speak'] } },
			},
			{
				displayName: 'Output Format',
				name: 'outputFormat',
				type: 'options',
				options: [
					{ name: 'AAC', value: 'aac' },
					{ name: 'FLAC', value: 'flac' },
					{ name: 'MP3', value: 'mp3' },
					{ name: 'Opus', value: 'opus' },
					{ name: 'PCM', value: 'pcm' },
					{ name: 'WAV', value: 'wav' },
				],
				default: 'mp3',
				displayOptions: { show: { operation: ['speak'] } },
			},
			{
				displayName: 'Put Output in Field',
				name: 'outputBinaryPropertyName',
				type: 'string',
				default: 'data',
				hint: 'The name of the output binary field for the audio',
				displayOptions: { show: { operation: ['speak'] } },
			},
			{
				displayName: 'Options',
				name: 'speakOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: { show: { operation: ['speak'] } },
				options: [
					{
						displayName: 'Instructions',
						name: 'instructions',
						type: 'string',
						default: '',
						placeholder: 'warm, softly spoken',
						description: 'How the voice should sound',
					},
					{
						displayName: 'Speed',
						name: 'speed',
						type: 'number',
						typeOptions: { minValue: 0.5, maxValue: 2, numberPrecision: 2 },
						default: 1,
					},
					{
						displayName: 'Quality',
						name: 'quality',
						type: 'options',
						options: [
							{ name: 'Best', value: 'best' },
							{ name: 'Fast', value: 'fast', description: 'Quicker first sound' },
						],
						default: 'best',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('yoobApi');
		const baseUrl = String(credentials.baseUrl || 'https://tts-api.yoob.com/v1').replace(/\/+$/, '');

		for (let i = 0; i < items.length; i++) {
			const operation = this.getNodeParameter('operation', i) as string;
			try {
				if (operation === 'transcribe') {
					const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
					const model = this.getNodeParameter('model', i) as string;
					const options = this.getNodeParameter('transcribeOptions', i, {}) as IDataObject;
					const binary = this.helpers.assertBinaryData(i, binaryPropertyName);
					const buffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);

					const form = new FormData();
					form.append(
						'file',
						new Blob([new Uint8Array(buffer)], { type: binary.mimeType || 'application/octet-stream' }),
						binary.fileName || 'audio',
					);
					form.append('model', model);
					form.append('response_format', 'verbose_json');
					if (options.language) form.append('language', String(options.language));
					if (options.vocabulary) form.append('vocabulary', String(options.vocabulary));
					if (options.emotion !== undefined) form.append('emotion', options.emotion ? 'true' : 'false');

					const request: IHttpRequestOptions = {
						method: 'POST',
						url: `${baseUrl}/audio/transcriptions`,
						body: form,
						json: true,
					};
					const response = (await this.helpers.httpRequestWithAuthentication.call(
						this,
						'yoobApi',
						request,
					)) as IDataObject;
					returnData.push({ json: response, pairedItem: { item: i } });
				} else if (operation === 'speak') {
					const text = this.getNodeParameter('text', i) as string;
					if (!text.trim()) {
						throw new NodeOperationError(this.getNode(), 'Text is empty', { itemIndex: i });
					}
					const voice = this.getNodeParameter('voice', i) as string;
					const outputFormat = this.getNodeParameter('outputFormat', i) as string;
					const outputField = this.getNodeParameter('outputBinaryPropertyName', i) as string;
					const options = this.getNodeParameter('speakOptions', i, {}) as IDataObject;

					const body: IDataObject = {
						model: 'yoob-tts-1',
						voice,
						input: text,
						response_format: outputFormat,
					};
					if (options.instructions) body.instructions = options.instructions;
					if (options.speed !== undefined) body.speed = options.speed;
					if (options.quality) body.quality = options.quality;

					const audio = (await this.helpers.httpRequestWithAuthentication.call(this, 'yoobApi', {
						method: 'POST',
						url: `${baseUrl}/audio/speech`,
						body,
						json: true,
						encoding: 'arraybuffer',
					})) as ArrayBuffer;
					const binaryData = await this.helpers.prepareBinaryData(
						Buffer.from(audio),
						`speech.${outputFormat}`,
						AUDIO_MIME_TYPES[outputFormat] ?? 'application/octet-stream',
					);
					returnData.push({
						json: { voice, format: outputFormat, characters: text.length },
						binary: { [outputField]: binaryData },
						pairedItem: { item: i },
					});
				} else if (operation === 'listVoices') {
					const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'yoobApi', {
						method: 'GET',
						url: `${baseUrl}/voices`,
						json: true,
					})) as IDataObject;
					const voices = (response.data ?? response.voices ?? response) as IDataObject[] | IDataObject;
					if (Array.isArray(voices)) {
						for (const voice of voices) returnData.push({ json: voice, pairedItem: { item: i } });
					} else {
						returnData.push({ json: voices, pairedItem: { item: i } });
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, {
						itemIndex: i,
					});
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
