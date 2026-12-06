/**
 * Lexiweft — Adaptive Reader for Gemini™ (Zero-PII)
 * Cross-Browser Promise Adapter (Chrome, Edge, Brave, Arc, Firefox Desktop/Android, Safari)
 */

const rawApi = typeof globalThis.browser !== 'undefined' ? globalThis.browser : globalThis.chrome;

function promisify(fn, ctx) {
  return (...args) => {
    if (!fn) return Promise.reject(new Error('Extension API unavailable.'));
    if (typeof globalThis.browser !== 'undefined') {
      return fn.apply(ctx, args);
    }
    return new Promise((resolve, reject) => {
      try {
        const maybePromise = fn.call(ctx, ...args, (res) => {
          const err = rawApi?.runtime?.lastError;
          if (err) {
            reject(new Error(err.message || String(err)));
          } else {
            resolve(res);
          }
        });
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  };
}

export const ext = {
  raw: rawApi,
  storageLocal: {
    get: (keys) => promisify(rawApi?.storage?.local?.get, rawApi?.storage?.local)(keys),
    set: (items) => promisify(rawApi?.storage?.local?.set, rawApi?.storage?.local)(items),
    remove: (keys) => promisify(rawApi?.storage?.local?.remove, rawApi?.storage?.local)(keys),
    clear: () => promisify(rawApi?.storage?.local?.clear, rawApi?.storage?.local)(),
    onChanged: rawApi?.storage?.onChanged
  },
  downloads: {
    download: (opts) => promisify(rawApi?.downloads?.download, rawApi?.downloads)(opts),
    search: (q) => promisify(rawApi?.downloads?.search, rawApi?.downloads)(q),
    show: (id) => {
      if (rawApi?.downloads?.show) {
        rawApi.downloads.show(id);
      }
    },
    showDefaultFolder: () => {
      if (rawApi?.downloads?.showDefaultFolder) {
        rawApi.downloads.showDefaultFolder();
      }
    }
  },
  tabs: {
    query: (q) => promisify(rawApi?.tabs?.query, rawApi?.tabs)(q),
    get: (id) => promisify(rawApi?.tabs?.get, rawApi?.tabs)(id),
    sendMessage: (tabId, msg) => promisify(rawApi?.tabs?.sendMessage, rawApi?.tabs)(tabId, msg),
    create: (opts) => promisify(rawApi?.tabs?.create, rawApi?.tabs)(opts)
  },
  scripting: {
    executeScript: (opts) => promisify(rawApi?.scripting?.executeScript, rawApi?.scripting)(opts),
    registerContentScripts: (scripts) =>
      promisify(rawApi?.scripting?.registerContentScripts, rawApi?.scripting)(scripts),
    unregisterContentScripts: (filter) =>
      promisify(rawApi?.scripting?.unregisterContentScripts, rawApi?.scripting)(filter),
    getRegisteredContentScripts: (filter) =>
      promisify(rawApi?.scripting?.getRegisteredContentScripts, rawApi?.scripting)(filter)
  },
  permissions: {
    contains: (perms) => promisify(rawApi?.permissions?.contains, rawApi?.permissions)(perms),
    request: (perms) => promisify(rawApi?.permissions?.request, rawApi?.permissions)(perms),
    remove: (perms) => promisify(rawApi?.permissions?.remove, rawApi?.permissions)(perms),
    getAll: () => promisify(rawApi?.permissions?.getAll, rawApi?.permissions)()
  },
  action: {
    setBadgeText: (details) => promisify(rawApi?.action?.setBadgeText, rawApi?.action)(details),
    setBadgeBackgroundColor: (details) =>
      promisify(rawApi?.action?.setBadgeBackgroundColor, rawApi?.action)(details)
  },
  runtime: {
    sendMessage: (msg) => promisify(rawApi?.runtime?.sendMessage, rawApi?.runtime)(msg),
    sendNativeMessage: (hostName, msg) =>
      promisify(rawApi?.runtime?.sendNativeMessage, rawApi?.runtime)(hostName, msg),
    connect: (opts) => rawApi?.runtime?.connect(opts),
    openOptionsPage: () => promisify(rawApi?.runtime?.openOptionsPage, rawApi?.runtime)(),
    getURL: (p) => rawApi?.runtime?.getURL(p),
    onInstalled: rawApi?.runtime?.onInstalled,
    onStartup: rawApi?.runtime?.onStartup,
    onMessage: rawApi?.runtime?.onMessage,
    onConnect: rawApi?.runtime?.onConnect
  },
  commands: {
    onCommand: rawApi?.commands?.onCommand
  }
};
