/*
 * What the pages need to know, read at run time (so it can be changed after a deploy):
 *   sites.json       the addresses of the two repos: where this client is, and where the second site is
 *   envs.json        the widget of each environment: host, and the test button (widget id, API key)
 *   sites.local.json optional, never committed: the addresses of the two dev servers (localhost), for local use
 *   envs.local.json  optional, never committed: the real test button of an environment, for local use
 * The checks need no valid button: with "none" the widget loads and can be stress-tested all the same, only its button is not drawn.
 */
async function readJson(name) {
    try {
        const response = await fetch(new URL(name, document.baseURI), { cache: 'no-store' });
        return response.ok ? await response.json() : null;
    } catch {
        return null;
    }
}

function trimSlash(address) {
    return address.replace(/\/+$/, '');
}

export async function loadConfig() {
    const sites = { ...(await readJson('sites.json')), ...((await readJson('sites.local.json')) || {}) };
    const envs = await readJson('envs.json');
    const local = (await readJson('envs.local.json')) || {};
    const merged = {};
    Object.keys(envs).forEach((name) => {
        merged[name] = { ...envs[name], ...(local[name] || {}) };
    });
    const trimmed = { client: trimSlash(sites.client), second: trimSlash(sites.second) };
    // two repos of one GitHub account are two paths of one origin (account.github.io): then the second site is not "another site"
    const sameOrigin = new URL(trimmed.client).origin === new URL(trimmed.second).origin;
    return { sites: trimmed, sameOrigin, envs: merged };
}
