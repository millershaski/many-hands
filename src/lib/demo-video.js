// The demonstration video on the log-in and sign-up page (components/DemoVideo.jsx).
export const DEMO_VIDEO_ID = 'dBLP9SFpZiQ';

// YouTube's privacy-enhanced player, which doesn't set cookies until the video is played.
export const youtubeEmbedUrl = (id) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
