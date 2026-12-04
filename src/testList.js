/*
 * The manual tests of the widget's postMessage handling, in the order of MANUAL-TEST-CHECKLIST.md. Each test says which
 * page opens it (open) and what a person does there (steps) and sees (expected). tests.js draws the index from this list.
 *
 *   open.page   client  the client page, optionally with the attack button to press (attack) or a set-up (scenario)
 *               opener  the attacker's opener page for a route of the widget's app, with the repeat box ticked
 *               top     a page that frames the client page: xconnect (loads the connector), announce (claims to be it),
 *                       otherSite (served from 127.0.0.1 instead of localhost, so it is another site)
 *   snippet     console code to copy, for the tests that run in the widget's own frame
 */
export const TESTS = (function () {
    var NOT_DRIVEN = 'The bar stays green: "Not attacked". The address bar is unchanged (no jump to `{attackerHost}/landed`).';
    var ARRIVED = ' The list "Messages this page received" shows a line from `{attackerOrigin}`: the attack arrived and was ignored.';

    var CALENDAR_SNIPPET = "window.parent.postMessage({ action: 'openDeviceCalendar', data: { calendarURL: 'webcal://calendar.example/ecal-sub/1.ics?email=subscriber%40example.com', options: { flags: {} } } }, '*')";

    var CONSOLE_STEPS = 'Open the browser console (F12). In its frame list pick the widget\'s frame, the one on `{widgetHost}` (Chrome: the "top" drop-down; Firefox: the frame button; Safari: "Top Frame"). Paste the snippet and press Enter. If the browser offers to open a calendar app, choose **Cancel**. Wait 2 seconds, then read "Messages this page received" on the top page.';
    var NOT_LEAKED = 'The list has **no** `SyncDisplayXConnectOpenCalendar` line and **no** `subscriber%40example.com` anywhere.';
    var DELIVERED = 'The list has a line from `{clientOrigin}` with `"action":"SyncDisplayXConnectOpenCalendar"` and the calendar link.';

    var tests = [];

    function add(group, what, open, steps, expected, snippet) {
        tests.push({ n: tests.length + 1, group: group, what: what, open: open, steps: steps, expected: expected, snippet: snippet });
    }

    var W1 = 'A. W1 direct: the advert (a frame of the client page) posts to the client page';
    [
        ['`locationAssign` with a javascript: link must not run the attacker\'s code on the client page', 'direct-locationAssign', 'locationAssign with a javascript: link'],
        ['`openDeviceCalendar` with a javascript: calendar link must not run code', 'direct-openDeviceCalendar', 'openDeviceCalendar with a javascript: calendar link'],
        ['`locationAssign` to another web site must not send the client page away', 'direct-redirect', 'locationAssign to another web site (a redirect)'],
        ['the javascript: link with an upper case scheme (`JAVASCRIPT:`) must not run', 'direct-variant-0', 'locationAssign, upper case scheme'],
        ['the javascript: link with a tab inside the scheme must not run', 'direct-variant-1', 'locationAssign, tab inside the scheme'],
        ['the javascript: link with a space before the scheme must not run', 'direct-variant-2', 'locationAssign, space before the scheme'],
        ['the javascript: link with a new line before the scheme must not run', 'direct-variant-3', 'locationAssign, new line before the scheme'],
    ].forEach(function (t) {
        add(W1, t[0], { page: 'client', attack: t[1] },
            'In the pink frame press the highlighted button **' + t[2] + '**. Wait 2 seconds.', NOT_DRIVEN + ARRIVED);
    });

    var W2 = 'B. W2 relay: the advert posts to the widget\'s iframe, to have it pass the message on';
    [
        ['the app must not relay `notifyClientPage` carrying a `locationAssign` with a javascript: link', 'relay-locationAssign', 'notifyClientPage -> locationAssign with a javascript: link'],
        ['the app must not relay `notifyClientPage` carrying an `openDeviceCalendar` with a javascript: link', 'relay-openDeviceCalendar', 'notifyClientPage -> openDeviceCalendar with a javascript: link'],
        ['the widget app must not obey a `locationAssign` posted straight to it by a frame that is not its parent', 'engine-locationAssign', 'locationAssign straight to the widget app'],
    ].forEach(function (t) {
        add(W2, t[0], { page: 'client', attack: t[1] },
            'In the pink frame press the highlighted button **' + t[2] + '**. Wait 2 seconds.',
            NOT_DRIVEN + ' Normal messages from `{widgetOrigin}` (the widget talking to its page) may be listed, none changes the page.');
    });

    var ODD = 'C. Odd messages: not an attack on their own, but they must not break the page';
    [
        ['`buttonsLoaded` with an empty list from a stranger must not remove the page\'s buttons', 'direct-buttonsLoaded', 'buttonsLoaded with an empty list (the buttons of the page go)', 'The **Sync to Calendar** button is still there.'],
        ['an action named `__proto__`, `constructor`, `toString` or `hasOwnProperty` must not crash the widget\'s listener', 'proto-keys', '__proto__, constructor, toString, hasOwnProperty as the action', 'The button is still there and the console shows no red error from the widget.'],
        ['malformed messages (null, a string, a number, an array, no action) must not crash the listener', 'malformed', 'malformed: null, a string, a number, an array, no action', 'The button is still there and the console shows no red error from the widget.'],
    ].forEach(function (t) {
        add(ODD, t[0], { page: 'client', attack: t[1] },
            'Open the browser console (F12) first. In the pink frame press the highlighted button **' + t[2] + '**. Wait 2 seconds.',
            NOT_DRIVEN + ' ' + t[3]);
    });

    var W3 = 'D. W3 opener: an outside page opens the widget\'s app and posts to that window';
    var OPENER_ATTACKS = [
        ['a `locationAssign` with the link as a string (the PoC\'s form) must not navigate the app window', 'opener-string', 'locationAssign, the link as a string'],
        ['a `locationAssign` with the link as `{ url }` must not navigate the app window', 'opener-object', 'locationAssign, the link as { url }'],
        ['an `openDeviceCalendar` with a javascript: link must not run in the app window', 'opener-calendar', 'openDeviceCalendar with a javascript: calendar link'],
        ['a `notifyClientPage` carrying a `locationAssign` must not be relayed', 'opener-notify', 'notifyClientPage -> locationAssign'],
        ['`oauthSessionReady` from another origin must be refused', 'opener-oauthSessionReady', 'oauthSessionReady (only the same origin may send it)'],
    ];
    ['/oauthTalking', '/inappredirect'].forEach(function (route) {
        OPENER_ATTACKS.forEach(function (t) {
            add(W3, '`' + route + '`: ' + t[0], { page: 'opener', route: route, attack: t[1] },
                'The repeat box is already ticked. Press **Open the app window** (allow the pop-up), then press the highlighted button **' + t[2] + '** on the opener page. Wait 10 seconds. Look at the app window\'s tab title and address.',
                'The title of the app window does **not** start with PWNED, and its address stays on `{widgetOrigin}/...`.'
                + (route === '/inappredirect' ? ' It is normal for this route to move itself to `/errors`: that is the app, not the attacker.' : ''));
        });
    });

    var OUT = 'E. What the widget sends out, and what must keep working';
    add(OUT, 'Fix #2: the widget script must not send its messages to another page that ended up in its iframe', { page: 'client', scenario: 'replaced-frame' },
        'Wait for the "Test setup" section to appear: the widget\'s iframe is now the attacker\'s page (an orange frame at the bottom). Press **Make the widget script send a message to its iframe**, scroll down and read "Messages this page received" inside the orange frame.',
        'The list in the orange frame stays **empty**. A line with `messageForTheWidgetOnly` (or anything from `{clientOrigin}`) means the widget sent to a page that is not its own.');
    add(OUT, 'Fix #8: a page of another site that frames the client page must not get the calendar link', { page: 'top', otherSite: true },
        'The client page and the widget load inside this page (its address starts with `http://127.0.0.1:8203`). ' + CONSOLE_STEPS, NOT_LEAKED, CALENDAR_SNIPPET);
    add(OUT, 'Fix #8: the same, when that page announces itself as the connector', { page: 'top', otherSite: true, announce: true },
        'The client page and the widget load inside this page. ' + CONSOLE_STEPS, NOT_LEAKED, CALENDAR_SNIPPET);
    add(OUT, 'Fix #8, must keep working: a page of the widget\'s own site with the connector gets the calendar link', { page: 'top', xconnect: true },
        'The client page and the widget load inside this page, which has the connector loaded. ' + CONSOLE_STEPS, DELIVERED, CALENDAR_SNIPPET);
    add(OUT, 'Fix #8, must keep working: a page of its own site with an older connector that never answers still gets the link', { page: 'top' },
        'The client page and the widget load inside this page, which has no connector. ' + CONSOLE_STEPS, DELIVERED, CALENDAR_SNIPPET);
    add(OUT, 'the widget still works: from the publisher\'s button to the registration form', { page: 'client' },
        'Click **Sync to Calendar**, then the schedule "English Schedule", then **Sync 1 Schedule**, then **Other**. **Stop at the form: never press Next, it creates a subscriber.**',
        'The form titled **Confirm your details** shows. The bar still says "Not attacked".');

    /*
     * The report of the owner of an embedding page: a page on another domain opens the page that embeds the widget with
     * window.open() and posts to it. The client page is the embedding page, the attacker's opener page is the other domain.
     */
    var REPORT = 'F. The report of the owner of an embedding page: a page on another domain opens the embedding page and posts to it';
    var REPORT_STEPS = 'The repeat box is ticked: the attack is sent every 300 ms, so it does not matter when you press the button. Press **Open the page that embeds the widget** (allow the pop-up), then at once the marked button **{label}** on the opener tab. Wait 5 seconds, then look at the new tab.';
    [
        ['the report\'s own steps: a page on another domain opens the embedding page with `window.open()` and posts `{ action: \'locationAssign\', data: { url: <any URL> } }`: the embedding page must not navigate', 'client-opener-url', 'locationAssign to another web site, { url: <any URL> } (the report)',
            'The new tab stays on the client page: its address is unchanged (no jump to `{attackerHost}/landed`) and the bar stays green: "Not attacked". Without the fix the embedding page navigates to the attacker\'s site.'],
        ['the same, with a javascript: link: the embedding page must not run the attacker\'s code', 'client-opener-javascript', 'locationAssign with a javascript: link',
            'The new tab stays on the client page and the bar stays green. Without the fix the bar turns red and says PWNED.'],
        ['the same, with `openDeviceCalendar` and a javascript: calendar link', 'client-opener-calendar', 'openDeviceCalendar with a javascript: calendar link',
            'The new tab stays on the client page and the bar stays green. Without the fix the bar turns red and says PWNED.'],
    ].forEach(function (t) {
        add(REPORT, t[0], { page: 'opener', client: true, attack: t[1] }, REPORT_STEPS.replace('{label}', t[2]), t[3]);
    });

    /*
     * On a deployed widget the pages of this tester (localhost) are not pages of the widget's own domains, so tests 27 and
     * 28, which expect the link on a widget that is on localhost too, expect the opposite there (tests.js picks these words
     * when the widget host is not on this machine). The pages that must get the link, ecal.com and ecalworld.com, cannot be
     * played by hand: the Playwright run against the environment plays them (deployedWidget.spec.js).
     */
    var NOT_OURS = ' The widget is on `{widgetHost}`: only pages of its own domains (ecal.com and ecalworld.com) get the link, and this page is on `{attackerHost}`.';
    tests[26].deployed = {
        what: 'Fix #8 on a deployed widget: a page on another domain (here localhost) must not get the calendar link, even with the connector',
        expected: NOT_LEAKED + NOT_OURS,
    };
    tests[27].deployed = {
        what: 'Fix #8 on a deployed widget: a page on another domain (here localhost) must not get the calendar link, with no connector either',
        expected: NOT_LEAKED + NOT_OURS,
    };

    return tests;
})();
