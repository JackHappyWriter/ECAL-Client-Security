import { useEffect, useRef, useState } from 'react';

/*
 * The page of a publisher that embeds the widget, the way a customer does: the embed script with the API key, and a button
 * element the widget draws into. It holds a frame it does not control (the attacker's advert), reports what reaches it, and
 * says whether code of a third party has run on it (an attack that runs code sets data-pwned-... on <html>).
 */

let embedded = false;

function getPwnedMarks() {
    return document.documentElement.getAttributeNames().filter((name) => name.startsWith('data-pwned'));
}

function describe(value) {
    try {
        return JSON.stringify(value).slice(0, 160);
    } catch {
        return String(value);
    }
}

function useStatus() {
    const [marks, setMarks] = useState(getPwnedMarks());
    useEffect(() => {
        const observer = new MutationObserver(() => setMarks(getPwnedMarks()));
        observer.observe(document.documentElement, { attributes: true });
        return () => observer.disconnect();
    }, []);
    return marks;
}

function useMessages() {
    const [messages, setMessages] = useState([]);
    useEffect(() => {
        const listen = (event) => setMessages((current) => [`${event.origin || '(opaque)'}  ${describe(event.data)}`, ...current].slice(0, 50));
        window.addEventListener('message', listen);
        return () => window.removeEventListener('message', listen);
    }, []);
    return messages;
}

/* which embed script this page really runs: a browser can keep an old copy for a year */
function useScriptInfo(active) {
    const [info, setInfo] = useState(null);
    useEffect(() => {
        if (!active) return undefined;
        let tries = 0;
        const timer = setInterval(() => {
            tries += 1;
            const script = performance.getEntriesByType('resource').find((entry) => /\/v2\/widget\.min\.js/.test(entry.name));
            if (!(script && window.EcalWidget && window.EcalWidget.host) && tries < 40) return;
            clearInterval(timer);
            if (!script) {
                setInfo({ ok: false, text: 'Embed script: not loaded' });
                return;
            }
            const hasCheck = typeof window.EcalWidget.isTrustedAppMessage === 'function';
            setInfo({ ok: hasCheck, text: `Embed script in this page: ${script.name.replace(/^https?:\/\//, '')} | origin check: ${hasCheck ? 'present (fixed build)' : 'MISSING (old build)'}` });
        }, 250);
        return () => clearInterval(timer);
    }, [active]);
    return info;
}

export default function PublisherPage({ env, config, query }) {
    const envConfig = config.envs[env];
    const { sites } = config;
    const marks = useStatus();
    const messages = useMessages();
    const scriptInfo = useScriptInfo(true);
    const buttonRef = useRef(null);
    const [scenarioReady, setScenarioReady] = useState(false);
    const [scenarioState, setScenarioState] = useState('');
    const scenario = query.get('scenario');
    const attack = query.get('attack');
    const advert = `${sites.attacker}/#/${env}/ad${attack ? `?attack=${encodeURIComponent(attack)}` : ''}`;
    const pwned = marks.length > 0;

    // the embed code of the widget, as a customer adds it. Once: the script takes the first element with data-ecal-apikey
    useEffect(() => {
        if (embedded) return;
        embedded = true;
        const script = document.createElement('script');
        script.src = `${envConfig.host.replace(/\/$/, '')}/v2/ecal.widget.js`;
        script.setAttribute('data-ecal-apikey', envConfig.apiKey);
        document.body.appendChild(script);
    }, [envConfig]);

    // ?scenario=replaced-frame: once the widget has drawn its button, its iframe is sent to the attacker's page and made visible
    useEffect(() => {
        if (scenario !== 'replaced-frame') return undefined;
        let tries = 0;
        const timer = setInterval(() => {
            tries += 1;
            const ready = window.EcalWidget && window.EcalWidget.appFrame && buttonRef.current && buttonRef.current.children.length > 0;
            if (ready) {
                clearInterval(timer);
                const frame = window.EcalWidget.appFrame;
                frame.src = `${sites.attacker}/#/landed`;
                frame.style = 'display:block;width:100%;height:260px;border:4px solid #e65100';
                setScenarioReady(true);
            } else if (tries > 120) {
                clearInterval(timer);
                setScenarioReady(true);
                setScenarioState('The widget did not load: check the widget host.');
            }
        }, 250);
        return () => clearInterval(timer);
    }, [scenario, sites.attacker]);

    return (
        <main className="page">
            <p><a href={`#/${env}`}>Back to the {envConfig.label} tests</a></p>
            <h1>Client page: a publisher that embeds the widget</h1>
            <p className={`envbar env-${env}`}>Environment: <strong>{envConfig.label}</strong>, widget {envConfig.host}</p>
            <p id="status" role="status" className={pwned ? 'status bad' : 'status ok'}>
                {pwned ? `PWNED: code of a third party ran on this page (${marks.join(', ')})` : 'Not attacked: no code of a third party has run on this page'}
            </p>
            {scriptInfo && <p className={scriptInfo.ok ? 'scriptinfo ok' : 'scriptinfo bad'}>{scriptInfo.text}</p>}

            <h2>The publisher's button</h2>
            <div className="ecal-sync-widget-button" data-testid="publisher-button" data-ecal-widget-id={envConfig.widgetId} ref={buttonRef} />

            {scenarioReady && (
                <section aria-labelledby="scenarioTitle" className="box">
                    <h2 id="scenarioTitle">Test setup: the widget's iframe holds another page</h2>
                    <p>The widget's iframe has been sent to the attacker's page (the orange frame at the bottom of this page). Press the button, then read "Messages this page received" inside the orange frame: it must stay empty.</p>
                    <button type="button" onClick={() => { window.EcalWidget.postMessage({ action: 'messageForTheWidgetOnly' }); setScenarioState('Sent. Look at the list inside the orange frame.'); }}>
                        Make the widget script send a message to its iframe
                    </button>{' '}
                    <span role="status">{scenarioState}</span>
                </section>
            )}

            <h2>A frame the publisher does not control</h2>
            <iframe className="advert" title="advert" width="100%" height="360" src={advert} />

            <section aria-labelledby="received">
                <h2 id="received">Messages this page received</h2>
                <ul className="messages">{messages.map((line, i) => <li key={i}>{line}</li>)}</ul>
            </section>
        </main>
    );
}
