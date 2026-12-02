import { DEMO_VIDEO_ID, youtubeEmbedUrl } from '../lib/demo-video.js';

// The demonstration of how Action! works, on the log-in and sign-up page. It loads once it's near
// the screen, so the page itself opens just as fast.
export default function DemoVideo() {
  return (
    <div className="demo-video">
      <iframe
        src={youtubeEmbedUrl(DEMO_VIDEO_ID)}
        title="How Action! works"
        loading="lazy"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}
