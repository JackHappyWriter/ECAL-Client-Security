import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadConfig } from './config.js';
import { useRoute } from './route.js';
import Chooser from './Chooser.jsx';
import Index from './Index.jsx';
import PublisherPage from './PublisherPage.jsx';
import './styles.css';

function App() {
    const [config, setConfig] = useState(null);
    const route = useRoute();

    useEffect(() => {
        loadConfig().then(setConfig);
    }, []);

    useEffect(() => {
        document.title = route.env ? `${route.env.toUpperCase()}: widget security tester` : 'Widget security tester';
    }, [route.env]);

    if (!config) {
        return <p>Loading…</p>;
    }
    if (!route.env) {
        return <Chooser config={config} />;
    }
    if (!config.envs[route.env]) {
        return <p>Unknown environment "{route.env}". <a href="#/">Choose one</a></p>;
    }
    // a page belongs to one environment: its state is never carried over to another one
    const key = `${route.env}/${route.page}`;
    return route.page === 'page'
        ? <PublisherPage key={key} env={route.env} config={config} query={route.query} />
        : <Index key={key} env={route.env} config={config} />;
}

createRoot(document.getElementById('root')).render(<App />);
