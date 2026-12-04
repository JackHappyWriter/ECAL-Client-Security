import { useState } from 'react';
import { TESTS } from './testList.js';

/*
 * The index of one environment: one row per test, with a link that opens the page already set up for it, what to do there,
 * what a pass looks like, and a place for the result. The widget host is the environment's and cannot be changed here.
 */

const RESULT_KEY = (env, n) => `widgetSecurity.${env}.result.${n}`;

function readStorage(key) {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeStorage(key, value) {
    try {
        if (value === null) {
            window.localStorage.removeItem(key);
        } else {
            window.localStorage.setItem(key, value);
        }
    } catch {
        // no storage (a private window): the page still works, results are just not kept
    }
}

function getWidgetParts(host) {
    try {
        const url = new URL(host);
        return { origin: url.origin, host: url.host, loopback: ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) };
    } catch {
        return { origin: host, host, loopback: false };
    }
}

function fill(text, vars) {
    return Object.entries(vars).reduce((result, [name, value]) => result.split(`{${name}}`).join(value), text);
}

/* **bold** and `code` in the texts of the list */
function Text({ text }) {
    return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((part, i) => {
        if (part.startsWith('**')) {
            return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        return part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>;
    });
}

function toQuery(params) {
    const text = new URLSearchParams(params).toString();
    return text ? `?${text}` : '';
}

/* the page of the test: the page that embeds the widget (client repo), or a page of the attacker repo */
function getLink(test, env, sites, widgetIsLocal) {
    const open = test.open;
    if (open.page === 'client') {
        const params = {};
        if (open.attack) params.attack = open.attack;
        if (open.scenario) params.scenario = open.scenario;
        return `${sites.client}/#/${env}/page${toQuery(params)}`;
    }
    if (open.page === 'opener') {
        const params = { attack: open.attack, repeat: '1' };
        if (open.client) params.target = 'client';
        else params.route = open.route;
        return `${sites.attacker}/#/${env}/opener${toQuery(params)}`;
    }
    const params = {};
    if (open.xconnect) params.xconnect = '1';
    if (open.announce) params.announce = '1';
    // a local widget trusts a page on its own host, so "another site" is the same page under another host name
    if (open.otherSite && widgetIsLocal) params.otherSite = '1';
    return `${sites.attacker}/#/${env}/top${toQuery(params)}`;
}

function Snippet({ code }) {
    const [state, setState] = useState('');
    const copy = () => {
        if (!navigator.clipboard) {
            setState('Could not copy: select the text and copy it');
            return;
        }
        navigator.clipboard.writeText(code).then(() => setState('Copied'), () => setState('Could not copy: select the text and copy it'));
    };
    return (
        <div>
            <code className="snippet">{code}</code>
            <button type="button" onClick={copy}>Copy snippet</button> <span role="status">{state}</span>
        </div>
    );
}

export default function Index({ env, config }) {
    const envConfig = config.envs[env];
    const { sites } = config;
    const parts = getWidgetParts(envConfig.host);
    const vars = {
        widgetOrigin: parts.origin,
        widgetHost: parts.host,
        attackerOrigin: new URL(sites.attacker).origin,
        attackerHost: new URL(sites.attacker).host,
        clientOrigin: new URL(sites.client).origin,
    };
    // Playwright ran these tests on the widget on this machine and on the test environment: all pass. Any other widget starts as Not run.
    const defaultResult = parts.loopback || env === 'test' ? 'pass' : '';
    const [saved, setSaved] = useState(() => Object.fromEntries(TESTS.map((t) => [t.n, readStorage(RESULT_KEY(env, t.n))])));
    const [copyState, setCopyState] = useState('');

    const getResult = (test) => (saved[test.n] === 'fail' || saved[test.n] === 'pass' ? saved[test.n] : defaultResult);
    const setResult = (test, value) => {
        const stored = value === defaultResult ? null : value;
        writeStorage(RESULT_KEY(env, test.n), stored);
        setSaved((current) => ({ ...current, [test.n]: stored }));
    };
    const counts = TESTS.reduce((sum, test) => ({ ...sum, [getResult(test) || 'none']: sum[getResult(test) || 'none'] + 1 }), { pass: 0, fail: 0, none: 0 });

    const getView = (test) => {
        const wording = !parts.loopback && test.deployed ? test.deployed : test;
        return { what: fill(wording.what, vars), steps: fill(test.steps, vars), expected: fill(wording.expected, vars) };
    };

    const copyResults = () => {
        const names = { pass: 'Pass', fail: 'Fail', '': 'Not run' };
        const lines = [`Environment: ${envConfig.label} (${envConfig.host})`, '', '| # | What is tested | Result |', '|---|---|---|'];
        TESTS.forEach((test) => lines.push(`| ${test.n} | ${getView(test).what.replace(/\*\*|`/g, '').replace(/\|/g, '/')} | ${names[getResult(test)]} |`));
        navigator.clipboard?.writeText(lines.join('\n')).then(() => setCopyState('Copied'), () => setCopyState('Could not copy'));
    };

    const reset = () => {
        if (!window.confirm('Set every result back to where it starts for this widget?')) return;
        TESTS.forEach((test) => writeStorage(RESULT_KEY(env, test.n), null));
        setSaved(Object.fromEntries(TESTS.map((t) => [t.n, null])));
    };

    const groups = [...new Set(TESTS.map((t) => t.group))];
    const isRun = parts.loopback || env === 'test';

    return (
        <main>
            <p><a href="#/">All environments</a></p>
            <h1>{envConfig.label}: widget security tests</h1>
            <p className={`envbar env-${env}`}>Widget under test: <strong>{envConfig.host}</strong></p>
            {config.sameOrigin && <p className="note" role="alert">The client and the attacker are on the same origin ({new URL(config.sites.client).origin}): the tests mean nothing like that. See the README.</p>}
            {env === 'prod' && <p className="warn">Production widget. Read only: never press Next on the registration form, and use no real customer key. Only this tester's own pages are attacked.</p>}

            <section className="box">
                <h2>Reading the pages</h2>
                <ul>
                    <li><strong>Reload a page before you start a test.</strong> A failed attack leaves marks on it. Opening the link again starts clean.</li>
                    <li>The client page has a status bar: green <em>"Not attacked: no code of a third party has run on this page"</em> is the good state, red <em>"PWNED"</em> means an attack got through.</li>
                    <li>Under the bar the client page names <strong>the embed script it is really running</strong>. <strong>MISSING (old build)</strong> in red means this browser runs an old copy (browsers may keep it for a year), whatever is deployed: hard reload (Cmd+Shift+R) or use a private window, then test again.</li>
                    <li>The pink frame is the attacker's advert, a frame inside the client page. The button a test is about is marked yellow with an orange border: <strong>you press it, the page never does</strong>.</li>
                    <li>Never press <strong>Next</strong> on the registration form: it creates a subscriber.</li>
                </ul>
            </section>

            {!isRun && (
                <p className="note" role="status">
                    This widget ({parts.host}) was not run by Playwright, so every Result starts as Not run. If it does not have the fix yet the attacks of tests 1 to 23 and 30 to 32 are expected to WORK:
                    the bar turns red and says PWNED, a page is sent to the attacker's site, or an app window's tab title starts with PWNED. That is the breach: set Fail.
                    Test 29 needs a button of this environment: the widget id and key in <code>envs.local.json</code> are the ones this page uses.
                </p>
            )}

            <p>
                <span className="summary" role="status">{counts.pass} passed, {counts.fail} failed{counts.none ? `, ${counts.none} not run` : ''} (of {TESTS.length})</span>{' '}
                <button type="button" onClick={copyResults}>Copy results as a table</button>{' '}
                <button type="button" onClick={reset}>Reset results</button> <span role="status">{copyState}</span>
            </p>

            {groups.map((group) => (
                <section key={group}>
                    <h2>{group}</h2>
                    <table>
                        <thead>
                            <tr><th scope="col">#</th><th scope="col">What is tested</th><th scope="col">Set up</th><th scope="col">What to do there</th><th scope="col">Expected on a pass</th><th scope="col">Result</th></tr>
                        </thead>
                        <tbody>
                            {TESTS.filter((t) => t.group === group).map((test) => {
                                const view = getView(test);
                                const result = getResult(test);
                                return (
                                    <tr key={test.n}>
                                        <th scope="row">{test.n}</th>
                                        <td><Text text={view.what} /></td>
                                        <td><a className="open" href={getLink(test, env, sites, parts.loopback)} target="_blank" rel="noopener">Open test {test.n}</a></td>
                                        <td><Text text={view.steps} />{test.snippet && <Snippet code={test.snippet} />}</td>
                                        <td><Text text={view.expected} /></td>
                                        <td>
                                            <select aria-label={`Result of test ${test.n}`} className={`result-${result || 'none'}`} value={result} onChange={(e) => setResult(test, e.target.value)}>
                                                <option value="">Not run</option>
                                                <option value="pass">Pass</option>
                                                <option value="fail">Fail</option>
                                            </select>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>
            ))}
        </main>
    );
}
