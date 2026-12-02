import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_VIDEO_ID, youtubeEmbedUrl } from '../src/lib/demo-video.js';

test('the log-in and sign-up page shows the demonstration video', () => {
  assert.equal(DEMO_VIDEO_ID, 'dBLP9SFpZiQ');
});
test("it plays in YouTube's privacy-enhanced player, without suggestions from other channels", () => {
  assert.equal(youtubeEmbedUrl('dBLP9SFpZiQ'), 'https://www.youtube-nocookie.com/embed/dBLP9SFpZiQ?rel=0');
});
test('an odd video id cannot break out of the address', () => {
  assert.equal(youtubeEmbedUrl('a/b?c'), 'https://www.youtube-nocookie.com/embed/a%2Fb%3Fc?rel=0');
});
