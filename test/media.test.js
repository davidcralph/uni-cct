/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { describe, expect, test } from 'bun:test';
import { WaveFile } from 'wavefile';

import { analyze, cannedAws, fixture } from './fakes.js';

function wav({ channels = 2, sampleRate = 16000, frames = 1600, bits = '16' } = {}) {
  const samples = new Int16Array(frames * channels).map((_, i) =>
    bits !== '16' ? 0 : i % 2 ? 1000 : 3000,
  );

  const wave = new WaveFile();
  wave.fromScratch(channels, sampleRate, bits, samples);

  return Buffer.from(wave.toBuffer());
}

describe('transcription', () => {
  test('WAV header is stripped, stereo is transcribed per channel, and the transcript feeds text analysis', async () => {
    const aws = cannedAws();
    const result = await analyze(wav(), 'talk.wav', { aws });

    expect(aws.sent.request).toMatchObject({
      IdentifyLanguage: true,
      LanguageOptions: 'en-US,es-US,fr-FR,de-DE,it-IT',
      MediaEncoding: 'pcm',
      MediaSampleRateHertz: 16000,
      EnableChannelIdentification: true,
      NumberOfChannels: 2,
    });

    const audio = Buffer.concat(aws.sent.audio);
    expect(audio.length).toBe(6400);
    expect(audio.readInt16LE(0)).toBe(3000);

    expect(result.transcript).toEqual({
      language: 'en-US',
      durationSeconds: 0.1,
      speakers: 2,
      segments: [
        { start: 0.12, end: 1.5, speaker: '0', text: 'Hello there.' },
        { start: 1.5, end: 2, speaker: '1', text: 'Hi.' },
      ],
      text: 'Hello there. Hi.',
    });

    expect(result.text).toEqual({ source: 'transcript' });
    expect(result.language.code).toBe('en');
    expect(result.video).toBeUndefined();
  });

  test('8-bit and float WAV are skipped without calling Transcribe', async () => {
    const aws = cannedAws();
    const eightBit = await analyze(wav({ bits: '8' }), 'old.wav', { aws });
    const float = await analyze(wav({ bits: '32f' }), 'float.wav', { aws });

    expect(eightBit.transcript).toEqual({ skipped: 'Only 16-bit PCM WAV can be transcribed' });
    expect(float.transcript).toEqual({ skipped: 'Only 16-bit PCM WAV can be transcribed' });
    expect(aws.calls).not.toContain('StartStreamTranscriptionCommand');
  });

  test("sample rates Transcribe can't take are skipped", async () => {
    const result = await analyze(wav({ sampleRate: 96000, channels: 1 }), 'hires.wav');
    expect(result.transcript).toEqual({ skipped: 'Sample rate 96000 Hz outside 8000-48000' });
  });

  test('audio over 10 minutes is skipped', async () => {
    const aws = cannedAws();
    const result = await analyze(
      wav({ channels: 1, sampleRate: 8000, frames: 8000 * 601 }),
      'long.wav',
      { aws },
    );

    expect(result.transcript).toEqual({ skipped: 'Audio longer than 10 minutes' });
    expect(aws.calls).not.toContain('StartStreamTranscriptionCommand');
  });

  test('stereo FLAC is sent as-is and transcribed per channel', async () => {
    const aws = cannedAws();
    const flac = fixture('stereo.flac');
    await analyze(flac, 'stereo.flac', { aws });

    expect(aws.sent.request).toMatchObject({
      MediaEncoding: 'flac',
      MediaSampleRateHertz: 22050,
      EnableChannelIdentification: true,
      NumberOfChannels: 2,
    });
    expect(aws.sent.request.ShowSpeakerLabel).toBeUndefined();
    expect(Buffer.concat(aws.sent.audio).equals(flac)).toBe(true);
  });

  test('Ogg Opus is sent at 48 kHz', async () => {
    const aws = cannedAws();
    await analyze(fixture('tone.opus'), 'tone.opus', { aws });

    expect(aws.sent.request).toMatchObject({
      MediaEncoding: 'ogg-opus',
      MediaSampleRateHertz: 48000,
      ShowSpeakerLabel: true,
    });
  });
});

describe('video', () => {
  test('MP4 is described by the video model', async () => {
    const aws = cannedAws();
    const result = await analyze(fixture('clip.mp4'), 'clip.mp4', { aws });

    const { modelId, messages } = aws.inputs.ConverseCommand;
    expect(modelId).toBe('test-video-model');
    expect(messages[0].content[0].video.format).toBe('mp4');
    expect(messages[0].content[0].video.source.bytes).toBeInstanceOf(Uint8Array);
    expect(result.video).toEqual({
      model: 'test-video-model',
      description: 'A red square for one second.',
      stopReason: 'end_turn',
    });
    expect(result.transcript).toBeUndefined();
  });

  test('video format comes from the content, not the filename', async () => {
    const result = await analyze(fixture('clip.mp4'), 'clip');
    expect(result.video.description).toBe('A red square for one second.');
  });
});
