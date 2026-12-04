import { useEffect, useState } from 'react';

/* #/<env>/<page>?query : the page of an environment. Nothing in the address means the list of environments. */
export function parseHash(hash) {
    const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
    const [env, page] = path.split('/');
    return { env: env || null, page: page || 'index', query: new URLSearchParams(query) };
}

export function useRoute() {
    const [hash, setHash] = useState(window.location.hash);
    useEffect(() => {
        const update = () => setHash(window.location.hash);
        window.addEventListener('hashchange', update);
        return () => window.removeEventListener('hashchange', update);
    }, []);
    return parseHash(hash);
}
