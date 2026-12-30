const env = import.meta.env;

/** False keeps search engines away. Set PUBLIC_LAUNCHED=true on the host to go public. */
export const LAUNCHED = env.PUBLIC_LAUNCHED === 'true';
export const EMAIL = 'oluwatosinaina424@gmail.com';
export const RESUME = 'https://drive.google.com/file/d/1EUmfzNEG1OQhLY-jpUdLWC2ZEialcp12/view';
export const BOOKING = [['15 minutes', 'https://cal.com/heisguyy/15min'], ['30 minutes', 'https://cal.com/heisguyy/30min']];
/** The transcription service, with no slash at the end. It must allow requests from this site's address. */
export const TRANSCRIBE_API = env.PUBLIC_TRANSCRIBE_API || 'https://fhotcnzhy3vowhhvg3usulozai0ufpjj.lambda-url.eu-central-1.on.aws';
/** The Remark42 server. While host is empty, essays show no comments section. site must match SITE on the server. */
export const COMMENTS = { host: (env.PUBLIC_REMARK_HOST || '').replace(/\/$/, ''), site: env.PUBLIC_REMARK_SITE || 'portfolio' };
