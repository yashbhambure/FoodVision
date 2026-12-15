/**
 * frontend/test/image_validation.test.mjs
 * Unit tests for client-side image validation and format sniffing.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { sniffImageFormatFromHeader, detectUnsupportedFormat } from '../src/utils/imageValidation.ts';

test('sniffs valid JPEG header (FF D8 FF)', () => {
  const header = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const format = sniffImageFormatFromHeader(header);
  assert.notEqual(format, null);
  assert.equal(format?.format, 'JPEG');
  assert.equal(format?.mimeType, 'image/jpeg');
  assert.equal(format?.extension, '.jpg');
});

test('sniffs valid PNG header (89 50 4E 47 0D 0A 1A 0A)', () => {
  const header = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const format = sniffImageFormatFromHeader(header);
  assert.notEqual(format, null);
  assert.equal(format?.format, 'PNG');
  assert.equal(format?.mimeType, 'image/png');
  assert.equal(format?.extension, '.png');
});

test('sniffs valid WebP header (RIFF....WEBP)', () => {
  // 'R','I','F','F', 0,0,0,0, 'W','E','B','P'
  const header = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  const format = sniffImageFormatFromHeader(header);
  assert.notEqual(format, null);
  assert.equal(format?.format, 'WEBP');
  assert.equal(format?.mimeType, 'image/webp');
  assert.equal(format?.extension, '.webp');
});

test('detects unsupported GIF header (GIF87a / GIF89a)', () => {
  const gifHeader = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  assert.equal(sniffImageFormatFromHeader(gifHeader), null);
  assert.equal(detectUnsupportedFormat(gifHeader), 'GIF');
});

test('detects unsupported BMP header (BM)', () => {
  const bmpHeader = new Uint8Array([0x42, 0x4d, 0x00, 0x00]);
  assert.equal(sniffImageFormatFromHeader(bmpHeader), null);
  assert.equal(detectUnsupportedFormat(bmpHeader), 'BMP');
});

test('rejects arbitrary binary data', () => {
  const binHeader = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04]);
  assert.equal(sniffImageFormatFromHeader(binHeader), null);
  assert.equal(detectUnsupportedFormat(binHeader), null);
});

