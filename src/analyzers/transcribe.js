/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { StartStreamTranscriptionCommand } from '@aws-sdk/client-transcribe-streaming';
import { WaveFile } from 'wavefile';

import { round } from '../util.js';

const LANGUAGE_OPTIONS = 'en-US,es-US,fr-FR,de-DE,it-IT';

const MAX_AUDIO_SECONDS = 600;

const OPUS_SAMPLE_RATE = 48_000;
const MIN_SAMPLE_RATE = 8_000;
const MAX_SAMPLE_RATE = 48_000;

const CHUNK_BYTES = 8_192;
const MAX_SEGMENTS = 200;

const TRANSCRIBE_MIME_TYPES = new Set(['audio/wav', 'audio/flac', 'audio/ogg; codecs=opus']);


function prepareAudio(buffer, mimeType, media) {
  const audio =
    mimeType === 'audio/wav'
      ? wavToPcm(buffer)
      : {
          encoding: mimeType === 'audio/flac' ? 'flac' : 'ogg-opus',
          audio: buffer,
          sampleRate: mimeType === 'audio/flac' ? media?.sampleRate : OPUS_SAMPLE_RATE,
          channels: media?.channels ?? 1,
          durationSeconds: media?.durationSeconds ?? null,
        };

  if (audio.skipped) return audio;
  if (audio.channels > 2) {
    return { 
      skipped: `${audio.channels}-channel audio not supported` 
    };
  }

  if (audio.durationSeconds > MAX_AUDIO_SECONDS) {
    return { 
      skipped: `Audio longer than ${MAX_AUDIO_SECONDS / 60} minutes` 
    };
  }
   
  if (!(audio.sampleRate >= MIN_SAMPLE_RATE && audio.sampleRate <= MAX_SAMPLE_RATE)) {
    return {
      skipped: `Sample rate ${audio.sampleRate ?? 'unknown'} Hz outside ${MIN_SAMPLE_RATE}-${MAX_SAMPLE_RATE}`,
    };
  }

  return audio;
}

function wavToPcm(buffer) {
  const { fmt, data } = new WaveFile(buffer);
  const pcm = fmt.audioFormat === 1 || (fmt.audioFormat === 0xfffe && fmt.subformat[0] === 1);

  if (!pcm || fmt.bitsPerSample !== 16) {
    return { 
      skipped: 'Only 16-bit PCM WAV can be transcribed' 
    };
  }

  const { numChannels: channels, sampleRate } = fmt;
  return {
    encoding: 'pcm',
    audio: data.samples,
    channels,
    sampleRate,
    durationSeconds: data.samples.length / 2 / channels / sampleRate,
  };
}

async function transcribe({ encoding, audio, sampleRate, channels, durationSeconds }, client) {
  async function* audioStream() {
    for (let offset = 0; offset < audio.length; offset += CHUNK_BYTES) {
      yield { AudioEvent: { AudioChunk: audio.subarray(offset, offset + CHUNK_BYTES) } };
    }
  }

  const response = await client.send(
    new StartStreamTranscriptionCommand({
      IdentifyLanguage: true,
      LanguageOptions: LANGUAGE_OPTIONS,
      MediaEncoding: encoding,
      MediaSampleRateHertz: sampleRate,
      ...(channels === 2
        ? { EnableChannelIdentification: true, NumberOfChannels: 2 }
        : { ShowSpeakerLabel: true }),
      AudioStream: audioStream(),
    }),
  );

  const segments = [];
  let language = null;

  for await (const event of response.TranscriptResultStream) {
    for (const result of event.TranscriptEvent?.Transcript?.Results ?? []) {
      const alternative = result.Alternatives?.[0];
      if (result.IsPartial || !alternative?.Transcript) continue;

      language ??= result.LanguageCode ?? null;

      segments.push({
        start: round(result.StartTime, 2),
        end: round(result.EndTime, 2),
        speaker:
          alternative.Items?.find((item) => item.Speaker)?.Speaker ?? result.ChannelId ?? null,
        text: alternative.Transcript,
      });
    }
  }

  return {
    language,
    durationSeconds: round(durationSeconds, 2),
    speakers: new Set(segments.map((segment) => segment.speaker).filter(Boolean)).size,
    segments: segments.slice(0, MAX_SEGMENTS),
    text: segments.map((segment) => segment.text).join(' '),
  };
}

export { TRANSCRIBE_MIME_TYPES, prepareAudio, transcribe };
