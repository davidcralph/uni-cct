/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
import { imageSize } from 'image-size';
import exifr from 'exifr';
import {
  DetectFacesCommand,
  DetectLabelsCommand,
  DetectModerationLabelsCommand,
} from '@aws-sdk/client-rekognition';

import { round } from '../util.js';

const LABEL_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

async function analyzeImage(buffer) {
  const { width, height, type } = imageSize(buffer);
  const exif = await exifr.parse(buffer).catch(() => undefined);

  return { width, height, format: type, exif: exif ?? null };
}

async function detectScene(buffer, rekognition) {
  const { Labels = [], ImageProperties } = await rekognition.send(
    new DetectLabelsCommand({
      Image: { Bytes: buffer },
      MaxLabels: 50,
      MinConfidence: 60,
      Features: ['GENERAL_LABELS', 'IMAGE_PROPERTIES'],
    }),
  );

  const quality = ImageProperties?.Quality;

  return {
    labels: Labels.map((label) => ({ name: label.Name, confidence: round(label.Confidence, 1) })),
    quality: quality
      ? {
          brightness: round(quality.Brightness, 1),
          sharpness: round(quality.Sharpness, 1),
          contrast: round(quality.Contrast, 1),
        }
      : null,

    dominantColors: (ImageProperties?.DominantColors ?? []).map((color) => ({
      hex: color.HexCode,
      name: color.SimplifiedColor,
      percent: round(color.PixelPercent, 1),
    })),
  };
}

const FACE_FLAGS = [
  'Smile',
  'Eyeglasses',
  'Sunglasses',
  'Beard',
  'Mustache',
  'EyesOpen',
  'MouthOpen',
];

async function detectFaces(buffer, rekognition) {
  const { FaceDetails = [] } = await rekognition.send(
    new DetectFacesCommand({ Image: { Bytes: buffer }, Attributes: ['ALL'] }),
  );

  return {
    count: FaceDetails.length,
    faces: FaceDetails.map((face) => ({
      confidence: round(face.Confidence, 1),
      ageRange: face.AgeRange ? { low: face.AgeRange.Low, high: face.AgeRange.High } : null,
      emotion:
        [...(face.Emotions ?? [])].sort((a, b) => b.Confidence - a.Confidence)[0]?.Type ?? null,
      ...Object.fromEntries(
        FACE_FLAGS.map((flag) => [
          flag[0].toLowerCase() + flag.slice(1),
          face[flag]?.Value ?? null,
        ]),
      ),
    })),
  };
}

async function detectModeration(buffer, rekognition) {
  const { ModerationLabels = [] } = await rekognition.send(
    new DetectModerationLabelsCommand({ Image: { Bytes: buffer }, MinConfidence: 50 }),
  );

  return {
    flagged: ModerationLabels.length > 0,
    labels: ModerationLabels.map((label) => ({
      name: label.Name,
      parent: label.ParentName || null,
      confidence: round(label.Confidence, 1),
    })),
  };
}

export { LABEL_MIME_TYPES, analyzeImage, detectScene, detectFaces, detectModeration };
