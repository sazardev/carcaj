import { type Platform, platformFromUserAgent } from "./shortcuts"

/**
 * Runtime platform, detected once from the webview user agent.
 * Kept out of the pure shortcut module so tests never touch browser globals.
 */
export const PLATFORM: Platform = platformFromUserAgent(navigator.userAgent)
