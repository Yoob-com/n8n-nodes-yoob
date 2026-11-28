# n8n-nodes-yoob

An [n8n](https://n8n.io) community node for [Yoob](https://yoob.com): speech-to-text and expressive text-to-speech.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Compatibility](#compatibility) · [Usage](#usage)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) and install `n8n-nodes-yoob`.

## Operations

- **Transcribe**: turn speech in an audio file (from any binary field) into text.
  - Models: `yoob-asr-pro-v1` (most accurate) and `yoob-asr-turbo-v1` (fastest).
  - Options: language (detected when empty), vocabulary (names and terms to favour), and emotion and sound tags per segment.
  - Output: the transcript, the detected language, the duration and timestamped segments.
- **Generate Speech**: turn text into expressive speech, returned as a binary file (MP3, WAV, PCM, FLAC, Opus or AAC). Inline tags such as `[laughing]`, `[sigh]` or `[whisper] ... [/whisper]` are performed, not read out. Options: instructions (for example "warm, softly spoken"), speed, quality.
- **List Voices**: the built-in voices and your cloned voices.

The node can also be used as a tool by n8n AI agents.

## Credentials

1. Get an API key at [app.yoob.com](https://app.yoob.com).
2. In n8n, create a **Yoob API** credential and paste the key. The base URL defaults to `https://tts-api.yoob.com/v1`.

## Compatibility

Tested with n8n 1.x and the `@n8n/node-cli` 0.58 toolchain. Requires Node.js 18 or newer.

## Usage

- **Transcribe calls or voice notes**: Google Drive / Gmail / Telegram trigger → Yoob (Transcribe) → your CRM, Slack or a database.
- **Voice replies**: an AI agent writes the text → Yoob (Generate Speech) → send the audio file.

## Development

```bash
npm install
npm test                     # build, then offline tests
YOOB_API_KEY=... npm test    # plus a live round trip (speak, then transcribe with both models)
npm run lint
```

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Yoob](https://yoob.com)

## License

[MIT](LICENSE.md)
