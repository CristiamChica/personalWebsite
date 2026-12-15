// The address is only assembled in the browser so it never appears as plain text in the HTML.
// Kept in its own module so the client script doesn't pull in seo.js and the post data.
export const EMAIL_DISPLAY = 'cristiam.chica at gmail dot com';
export const emailAddress = () => ['cristiam.chica', 'gmail.com'].join('@');
