/**
 * Asks the browser not to clear this site's data when space is short or it sits unused. Safari
 * clears the data of websites that are not opened for about a week, unless they are installed.
 * The answer does not matter to the app, so it is not waited for.
 */
export function requestPersistentStorage(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}
