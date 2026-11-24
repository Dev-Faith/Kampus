// Exercise the mobile React Native screen in a browser, with every API request intercepted.
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { spawn } = require('node:child_process');
const { createFixtures, user } = require('./notification-fixtures.cjs');
const fixture = createFixtures();
const origin = process.env.KAMPUS_UI_BASE_URL || 'http://localhost:8081';
const out = path.join(os.tmpdir(), 'kampus-notifications-check');
fs.mkdirSync(out, { recursive: true });
const browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=9354', '--user-data-dir=' + path.join(out, 'profile-' + Date.now()), 'about:blank'], { windowsHide: true, stdio: 'ignore' });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket, sequence = 0, script;
const pending = new Map(), errors = [];
function call(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
    setTimeout(() => { if (pending.delete(id)) reject(Error('Timeout: ' + method)); }, method === 'Page.navigate' ? 180000 : 30000).unref();
  });
}
async function ev(expression) {
  const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function until(expression) {
  for (let i = 0; i < 400; i++) { if (await ev(expression)) return; await delay(150); }
  throw Error('Not ready: ' + expression + '\n' + await ev('document.body?.innerText?.slice(0,1800)'));
}
async function clickLabel(label, prefix = false) {
  const query = `(()=>{const e=[...document.querySelectorAll('[role=button]')].find(e=>${prefix ? "(e.getAttribute('aria-label')||'').startsWith" : "e.getAttribute('aria-label')==="}${prefix ? '(' : ''}${JSON.stringify(label)}${prefix ? ')' : ''});if(!e)return false;e.click();return true;})()`;
  assert(await ev(query), 'Missing button: ' + label);
}
async function shot(name) {
  await delay(350);
  assert(await ev('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal overflow: ' + name);
  const result = await call('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.data, 'base64'));
}
async function checkTabs(labels, screenshot) {
  // Router can retain inactive screens in the DOM during transitions.
  const visibleTabs = `Array.from(document.querySelectorAll('[role="tab"]')).filter(e => e.checkVisibility() && !e.closest('[aria-hidden="true"], [inert]'))`;
  await until(`${visibleTabs}.length === ${labels.length}`);
  assert.deepEqual(await ev(`${visibleTabs}.map(e => e.getAttribute('aria-label'))`), labels);
  for (const label of [...labels.slice(1), labels[0]]) {
    const tab = `${visibleTabs}.find(e => e.getAttribute('aria-label') === ${JSON.stringify(label)})`;
    assert(await ev(`(()=>{const tab=${tab};if(!tab)return false;tab.click();return true;})()`));
    try {
      await until(`${tab}?.getAttribute('aria-selected') === 'true'`);
    } catch (error) {
      throw Error(error.message + '\nTabs: ' + await ev(`JSON.stringify({path:location.pathname,tabs:${visibleTabs}.map(e=>({label:e.getAttribute('aria-label'),selected:e.getAttribute('aria-selected')}))})`));
    }
    const currentPath = await ev('location.pathname');
    // Re-selecting a tab should preserve the route without crashing or pushing another tab.
    await ev(`${tab}.click()`);
    await delay(250);
    assert.equal(await ev('location.pathname'), currentPath);
  }
  const box = await ev(`(()=>{const r=${visibleTabs}.find(e=>e.getAttribute('aria-selected')==='true').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', ...box, button: 'left', clickCount: 1 });
  await delay(700);
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...box, button: 'left', clickCount: 1 });
  await shot(screenshot);
}
async function load(role = 'student', theme = 'light', width = 390, pathname = '/notifications') {
  fixture.state.role = role;
  if (script) await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
  const values = { '@kampus_access_token': 'local-fixture-only', '@kampus_refresh_token': 'local-fixture-only', '@kampus_user': JSON.stringify(user(role)), '@kampus_user_role': role, '@kampus_onboarding_completed': 'true', '@kampus_profile_completed': 'true', '@kampus_biometric_enabled': 'false', '@kampus_theme_preference': theme };
  const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.clear();for(const [k,v] of Object.entries(${JSON.stringify(values)}))localStorage.setItem(k,v);` });
  script = added.identifier;
  await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Page.navigate', { url: origin + pathname });
  if (pathname === '/notifications') await until("document.body.textContent.includes('Your payment is confirmed')");
}
(async () => {
  try {
    let tab;
    for (let i = 0; i < 100; i++) {
      try { tab = await (await fetch('http://127.0.0.1:9354/json/new?about:blank', { method: 'PUT' })).json(); break; } catch { await delay(150); }
    }
    if (!tab) throw Error('Browser unavailable');
    socket = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    socket.onmessage = event => {
      const message = JSON.parse(event.data), p = pending.get(message.id);
      if (p) { pending.delete(message.id); if (message.error) p.reject(Error(message.error.message)); else p.resolve(message.result); }
      else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      else if (message.method === 'Fetch.requestPaused') {
        const p = message.params;
        void (async () => {
          const r = await fixture.handle(p.request.url, p.request.method, JSON.parse(p.request.postData || '{}'));
          await call('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: r.status, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: origin }, { name: 'Access-Control-Allow-Headers', value: '*' }, { name: 'Access-Control-Allow-Methods', value: '*' }], body: Buffer.from(JSON.stringify(r.body)).toString('base64') });
        })().catch(e => errors.push(e.message));
      }
    };
    await call('Page.enable'); await call('Runtime.enable');
    await call('Fetch.enable', { patterns: [{ urlPattern: 'https://kampus-backend.vercel.app/*' }, { urlPattern: 'http://127.0.0.1:8099/*' }, { urlPattern: 'https://www.kampus.homes/*' }] });
    if (process.argv.includes('--tabs-only')) {
      await load('landlord', 'light', 390, '/dashboard');
      await checkTabs(['Dashboard', 'Properties', 'Bookings', 'Profile'], 'landlord-tabs');
      await load('student', 'light', 390, '/');
      await checkTabs(['Explore', 'Bookings', 'Profile'], 'student-tabs');
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ passed: true, checks: ['all student and landlord tabs', 're-selecting current tab', 'long press', 'no runtime errors'], screenshots: out }));
      return;
    }
    await load(); await shot('inbox-light');
    fixture.state.readDelay = 2000;
    await clickLabel('Unread. Your payment is confirmed', true);
    await until("location.pathname.includes('/booking/booking-fixture')");
    assert.equal(fixture.state.items[0].isRead, false, 'navigates before receipt finishes');
    await delay(2100); fixture.state.readDelay = 0;
    await call('Page.navigate', { url: origin + '/notifications' });
    await until("document.body.textContent.includes('Your payment is confirmed')");
    await clickLabel('Roommates notifications');
    await until("document.body.textContent.includes('Aisha sent you a message')");
    assert.equal(await ev("document.body.textContent.includes('Your payment is confirmed')"), false);
    await clickLabel('Unread. Aisha sent you a message', true);
    await until("location.search.includes('connectionId=connection-fixture')");
    await load('student', 'dark'); await shot('inbox-dark');
    await clickLabel('A fresh start, a place of your own', true);
    await until("!!document.querySelector('[role=dialog]')"); await shot('announcement-dark');
    await clickLabel('Close notification details');
    fixture.state.failRead = true;
    await clickLabel('Mark all notifications as read');
    await until("document.body.textContent.includes('Read status wasn’t saved')");
    assert(fixture.state.items.some(n => !n.isRead));
    fixture.state.failRead = false;
    await clickLabel('Mark all notifications as read');
    await until("!document.querySelector('[aria-label=\"Mark all notifications as read\"]')");
    await clickLabel('Unread notifications');
    await until("document.body.textContent.includes('Nothing left to catch up on.')"); await shot('all-read');
    await clickLabel('All notifications');
    fixture.state.failList = true;
    await clickLabel('Refresh notifications');
    await until("document.body.textContent.includes('Couldn’t refresh.')");
    assert(await ev("document.body.textContent.includes('Your payment is confirmed')"));
    fixture.state.failList = false;
    await load('landlord', 'light', 320); await shot('inbox-small');
    await clickLabel('Your payment is confirmed', true);
    await until("location.pathname.includes('/bookings') && location.search.includes('bookingId=booking-fixture')");
    await until("document.body.textContent.includes('QA Student')");
    await shot('landlord-booking');
    await checkTabs(['Dashboard', 'Properties', 'Bookings', 'Profile'], 'landlord-tabs');
    await load('student', 'light');
    await call('Page.navigate', { url: origin + '/' });
    await checkTabs(['Explore', 'Bookings', 'Profile'], 'student-tabs');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ passed: true, checks: ['student booking opens before read receipt', 'roommate connection', 'announcement sheet', 'light/dark/320px layout', 'mark-all failure and success', 'unread filter', 'cached inbox on refresh failure', 'landlord exact booking', 'all student and landlord tabs, re-selection and long press'], screenshots: out }));
  } catch (e) { console.error(e); if (socket) { try { await shot('failure'); } catch {} } process.exitCode = 1; }
  finally { socket?.close(); browser.kill(); }
})();
