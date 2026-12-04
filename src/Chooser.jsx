/* One page for each environment: nothing is switched in a page, so one environment cannot affect another. */
export default function Chooser({ config }) {
    return (
        <main>
            <h1>Widget security tester: client</h1>
            <p>Pick the environment to test. Each one has its own page, its own results and its own pages for the test itself (the page that embeds the widget). Open them in separate tabs if you like: they share nothing.</p>
            {config.sameOrigin && <p className="note" role="alert">The client and the second site are on the same origin ({new URL(config.sites.client).origin}). The tests mean nothing like that: the second site must be another site. Give one of the two repos another address (a custom domain, or another GitHub account or organisation) and put both addresses in <code>sites.json</code>. See the README.</p>}
            <ul className="envlist">
                {Object.entries(config.envs).map(([name, env]) => (
                    <li key={name} className={`env env-${name}`}>
                        <a href={`#/${name}`}><strong>{env.label}</strong></a>
                        <code>{env.host}</code>
                        {name === 'prod' && <span className="warn"> Production: a developer account made for testing, never press Next, only this tester's own pages are used.</span>}
                    </li>
                ))}
            </ul>
            <p>The second site is another repo: <code>{config.sites.second}</code>. Different addresses are different origins, which is what the tests need.</p>
        </main>
    );
}
