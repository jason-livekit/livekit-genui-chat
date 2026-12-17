/** Delays execution of a callback function by a specified number of milliseconds. */
export async function delay<T>(
  cb: (() => T) | (() => Promise<T>) | Promise<T>,
  ms: number,
): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  if (typeof cb === 'function') {
    return cb();
  }
  return cb;
}

export function stopPropagation(e: React.MouseEvent) {
  e.stopPropagation();
}

/** Whether a key event's target is a text field, where arrow keys belong to the caret. */
export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest('input, textarea, select, [contenteditable]') !== null
  );
}

export function isValidHttpUrl(url: string): boolean {
  if (url.length > 0 && !(url.startsWith('http://') || url.startsWith('https://'))) {
    return false;
  }
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely converts a `BigInt` to a `number`. If the value is already a `number`, it is returned as
 * is. If the value is a `BigInt` within the safe range of `numbers`, it is converted to a `number`.
 * Otherwise, an error is thrown.
 */
export function safeBigIntToNumber(value: number | bigint): number {
  if (typeof value === 'number') {
    return value;
  } else if (
    typeof value === 'bigint' &&
    value >= Number.MIN_SAFE_INTEGER &&
    value <= Number.MAX_SAFE_INTEGER
  ) {
    return Number(value);
  } else {
    throw new Error(
      `Value ${value.toString()} is too large to be converted from a BigInt to a number.`,
    );
  }
}

export enum OS {
  Windows = 'Windows',
  MacOS = 'MacOS',
  Linux = 'Linux',
  Android = 'Android',
  iOS = 'iOS',
  Unknown = 'Unknown',
}

export function getOS(): OS {
  if (typeof window === 'undefined') {
    return OS.Unknown;
  }

  const userAgent = window.navigator.userAgent;
  const platform = (window.navigator as any).userAgentData?.platform ?? window.navigator.platform;
  let os = null;

  if (/Windows/i.test(userAgent)) {
    os = OS.Windows;
  } else if (/Mac/i.test(userAgent) || platform.indexOf('Mac') !== -1) {
    os = OS.MacOS;
  } else if (/Linux/i.test(userAgent)) {
    os = OS.Linux;
  } else if (/Android/i.test(userAgent)) {
    os = OS.Android;
  } else if (/iPhone|iPad|iPod/i.test(userAgent)) {
    os = OS.iOS;
  } else {
    os = OS.Unknown;
  }

  return os;
}

/**
 * What `tinykeys` resolves `$mod` to on this platform, spelled as `aria-keyshortcuts` and
 * `userEvent.keyboard` spell it: Meta on Apple platforms, Control everywhere else.
 */
export function modifierKeyName(os: OS): 'Meta' | 'Control' {
  return os === OS.MacOS || os === OS.iOS ? 'Meta' : 'Control';
}

/** The same modifier as {@link modifierKeyName}, as a glyph to print rather than a key name. */
export function getMetaKey(os: OS): string {
  switch (os) {
    case OS.MacOS:
      return '⌘';
    case OS.Linux:
    case OS.Windows:
      return 'Ctrl+';
    case OS.Android:
    case OS.iOS:
    case OS.Unknown:
    default:
      return '';
  }
}

/** Constructs a string of environment variables for a project for copy/paste. */
export function constructEnvVarsStr(wssUrl: string, apiKey: string, apiSecret: string | undefined) {
  return [
    `LIVEKIT_URL=${wssUrl}`,
    `LIVEKIT_API_KEY=${apiKey}`,
    `LIVEKIT_API_SECRET=${apiSecret}`,
  ].join('\n');
}

/** Computes the SHA-256 hash of a string and returns it as a hex string. */
export async function sha256(message: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(message); // encode as (utf-8) Uint8Array
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8); // hash the message
  const hashArray = Array.from(new Uint8Array(hashBuffer)); // convert buffer to byte array
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join(''); // convert bytes to hex string
  return hashHex;
}
