// Local UI fixtures only. This module is never imported by the application.
const now = Date.now();
const make = (id, type, title, message, data, minutes, isRead = false) => ({ id, type, title, message, data, timestamp: new Date(now - minutes * 60000).toISOString(), isRead });
const initial = [
  make('payment-note', 'payment', 'Your payment is confirmed', 'Your room is one step closer. View your booking and arrange an inspection with your landlord.', { bookingId: 'booking-fixture' }, 4),
  make('roommate-note', 'roommate', 'Aisha sent you a message', '“Hi! I’m also looking around Gidankwano. Shall we compare a few places?”', { connectionId: 'connection-fixture' }, 22),
  make('inspection-note', 'inspection', 'Ready for your room inspection?', 'Check the room and receive your keys before sharing your private inspection code.', { bookingId: 'booking-fixture' }, 83),
  make('welcome-note', 'system', 'A fresh start, a place of your own', 'Welcome to Kampus. Find your space, meet a roommate, and keep every step of your move in one place. Your account updates will always be available here.', {}, 1500, true),
  make('old-booking', 'booking', 'Booking request received', 'Your landlord has received your request.', { bookingId: 'booking-fixture' }, 3000, true),
];
const user = role => ({ id: 'qa-user', role: role.toUpperCase(), fullName: 'Notification Tester', email: 'notifications@example.invalid', phone: '+2348010000000', profileStatus: 'COMPLETED', hasPassword: true, matricNumber: 'QA/2026/001', department: 'Engineering', bankName: 'QA bank', bankAccountNumber: '0000000000', bankAccountName: 'Notification Tester', bvn: '00000000000', student: { id: 'qa-student', department: 'Engineering' } });
const booking = { id: 'booking-fixture', status: 'CONFIRMED', tenant: { name: 'QA Student', email: 'student@example.invalid', phone: '+2348010000000' }, studentId: 'qa-student', lodgeId: 'unit-fixture', rent: 150000, serviceFee: 0, totalAmount: 150000, createdAt: new Date(now).toISOString(), moveInDate: '2026-12-01', specialRequests: '', lodge: { id: 'unit-fixture', title: 'Notification test room', rent: 150000, city: 'Minna', state: 'Niger', images: [], landlord: { fullName: 'QA Landlord', phone: '+2348010000000' } }, escrow: { id: 'e1', amount: 150000, status: 'HELD', isInspected: false, reviewRequired: false, inspectionDeadline: '2026-12-04' }, paymentMode: 'test', escrowCheckoutEnabled: false };
function createFixtures() {
  const state = { role: 'student', items: structuredClone(initial), failRead: false, failList: false, readDelay: 0, writes: [] };
  async function handle(url, method = 'GET', body = {}) {
    const route = new URL(url, 'http://localhost').pathname.replace(/^\/api/, '');
    let data = {}, status = 200;
    if (route === '/__qa') { Object.assign(state, body); return { status: 200, body: { ok: true } }; }
    if (route === '/auth/me') data = user(state.role);
    else if (route === '/auth/login') data = { user: user(state.role), accessToken: 'local-fixture-only', refreshToken: 'local-fixture-only' };
    else if (route === '/notifications' && method === 'GET') {
      if (state.failList) status = 503;
      data = { items: state.items, unreadCount: state.items.filter(n => !n.isRead).length, total: state.items.length };
    } else if (route.startsWith('/notifications/') && method === 'POST') {
      state.writes.push(route);
      if (state.readDelay) await new Promise(r => setTimeout(r, state.readDelay));
      if (state.failRead) status = 503;
      else if (route.endsWith('/read-all')) state.items.forEach(n => { n.isRead = true; });
      else { const n = state.items.find(n => route === '/notifications/' + n.id + '/read'); if (n) n.isRead = true; }
    } else if (route === '/bookings/booking-fixture') data = booking;
    else if (route === '/roommates/connections') data = [{ id: 'connection-fixture', listingId: 'roommate-fixture', direction: 'RECEIVED', status: 'ACCEPTED', otherName: 'Aisha Bello', message: 'Let’s find a place near campus.', listingActive: true }];
    else if (route.endsWith('/messages')) data = [{ id: 'message-fixture', body: 'Hi! I’m also looking around Gidankwano.', mine: false, createdAt: new Date(now).toISOString() }];
    else if (route === '/roommates/me') data = null;
    else if (route === '/auth/registration-status') data = { emailVerificationAvailable: true, verificationMethod: 'email' };
    else if (route === '/landlords/stats') data = { totalProperties: 0, availableProperties: 0, bookedProperties: 0, maintenanceProperties: 0, confirmedBookings: 0, pendingConfirmations: 0, revenue: 0, totalBookings: 0 };
    else data = { items: [], pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 } };
    return { status, body: { success: status < 400, statusCode: status, data, message: status === 503 ? 'Fixture service unavailable' : 'OK' } };
  }
  return { state, handle };
}
module.exports = { createFixtures, user };
if (require.main === module) {
  const fixture = createFixtures();
  require('node:http').createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    const result = await fixture.handle(req.url, req.method, body ? JSON.parse(body) : {});
    res.writeHead(result.status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' });
    res.end(JSON.stringify(result.body));
  }).listen(8099, '127.0.0.1', () => console.log('Local notification fixtures on 8099; no external writes'));
}
