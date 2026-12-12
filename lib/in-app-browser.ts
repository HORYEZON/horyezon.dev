/**
 * lib/in-app-browser.ts — is this page inside a social app's in-app browser
 * (Facebook, Messenger, Instagram, …) rather than the phone's own browser?
 * (v1.12, from kalamari.arts' lib/museum/inAppBrowser.ts.)
 *
 * Those WebViews don't offer passkeys, so the login page hides "Sign in with
 * Face ID / fingerprint" there and Admin → Security says to open the page in
 * Safari or Chrome. UA sniffing is the only signal they give; a miss just
 * means the normal UI, which is the right failure.
 */
export function isInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|MicroMessenger|Twitter|TikTok|Snapchat/i.test(ua);
}
