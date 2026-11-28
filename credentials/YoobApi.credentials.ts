import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class YoobApi implements ICredentialType {
	name = 'yoobApi';

	displayName = 'Yoob API';

	icon: Icon = { light: 'file:../icons/yoob.svg', dark: 'file:../icons/yoob.dark.svg' };

	documentationUrl = 'https://github.com/Yoob-com/n8n-nodes-yoob?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description: 'Your Yoob API key, from https://app.yoob.com',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://tts-api.yoob.com/v1',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/voices',
			method: 'GET',
		},
	};
}
