import React, { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { Bell, Check, ChevronDown, Crown, Flame, KeyRound, Moon, RotateCcw, Shield, TreePine, X } from 'lucide-react';
import { API_URL, api, setAuthToken } from './api.js';
import { getSuggestionHouseOptions } from './houseOptions.js';

const crestIcons = { key: KeyRound, moon: Moon, shield: Shield, crown: Crown, branch: TreePine };
const positiveCategories = [
  'Leadership & Responsibility',
  'Academic Effort',
  'Character & Community',
  'Creative Achievement',
  'Going the Extra Mile',
  'House Spirit',
  "Teacher's Choice"
];
const negativeCategories = ['Ecosystem Correction', "Teacher's Choice"];
const basePointValues = [5, 10, 20, 25, 50, 100];
const scalingTable = {
  'Hickory House': { 5: 5, 10: 10, 20: 20, 25: 25, 50: 50, 100: 100 },
  'Sycamore House': { 5: 10, 10: 20, 20: 40, 25: 50, 50: 100, 100: 200 },
  'Oak House': { 5: 9, 10: 18, 20: 35, 25: 45, 50: 90, 100: 185 },
  'Laurel House': { 5: 15, 10: 25, 20: 50, 25: 70, 50: 135, 100: 260 }
};
const houseIdentities = {
  'Oak House': { epithet: 'The Hearthkeeper', motif: 'Oak / Stone / Sheepsquatch', icon: Crown },
  'Sycamore House': { epithet: 'The Seeker', motif: 'Sycamore / Mist / Flatwoods', icon: Moon },
  'Hickory House': { epithet: 'The Edgewalker', motif: 'Hickory / Smoke / Mothman', icon: Shield },
  'Laurel House': { epithet: 'The Wildheart', motif: 'Laurel / Firelight / Snallygaster', icon: Flame }
};

function requestErrorMessage(error, fallback) {
  const message = error.response?.data?.message;
  if (!message) return fallback;
  if (message.includes('Transaction numbers') || message.includes('Mongo')) return fallback;
  return message;
}

function getPath() {
  return window.location.pathname || '/';
}

function navigate(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function App() {
  const [path, setPath] = useState(getPath());
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [publicHouses, setPublicHouses] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [staffHouses, setStaffHouses] = useState([]);
  const [events, setEvents] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [toast, setToast] = useState('');
  const [publicError, setPublicError] = useState('');

  useEffect(() => {
    const updatePath = () => setPath(getPath());
    window.addEventListener('popstate', updatePath);
    return () => window.removeEventListener('popstate', updatePath);
  }, []);

  useEffect(() => {
    loadPublicData();
    api.get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => setAuthToken(null))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    const socket = io(API_URL);
    socket.on('points:changed', (payload) => {
      setToast(`${payload.houseName} changed by ${payload.awardedPoints} points.`);
      loadPublicData();
      if (user && path === '/dashboard') loadStaffData();
    });
    return () => socket.disconnect();
  }, [user, path]);

  useEffect(() => {
    if (path === '/dashboard' && authChecked && !user) navigate('/staff');
    if (path === '/dashboard' && user) loadStaffData();
  }, [path, authChecked, user]);

  async function loadPublicData() {
    try {
      const houseRes = await api.get('/houses');
      setPublicHouses(houseRes.data.houses);
      setLastUpdated(new Date());
      setPublicError('');
    } catch (error) {
      setPublicError('Unable to load standings.');
    }
  }

  async function loadStaffData() {
    const [houseRes, eventRes, suggestionRes] = await Promise.all([
      api.get('/houses/staff/list'),
      api.get('/points/events'),
      api.get('/suggestions')
    ]);
    setStaffHouses(houseRes.data.houses);
    setEvents(eventRes.data.events);
    setSuggestions(suggestionRes.data.suggestions);
  }

  function logout() {
    setUser(null);
    setAuthToken(null);
    setStaffHouses([]);
    setEvents([]);
    setSuggestions([]);
    navigate('/');
  }

  if (path === '/staff') {
    return <StaffLoginPage user={user} setUser={setUser} />;
  }

  if (path === '/dashboard') {
    return (
      <ProtectedDashboard
        authChecked={authChecked}
        user={user}
        houses={staffHouses}
        events={events}
        suggestions={suggestions}
        loadPublicData={loadPublicData}
        loadStaffData={loadStaffData}
        onLogout={logout}
      />
    );
  }

  return (
    <PublicHome
      houses={publicHouses}
      lastUpdated={lastUpdated}
      error={publicError}
      toast={toast}
      setToast={setToast}
      onSuggestionCreated={() => setToast('Suggestion sent to the lodge ledger.')}
    />
  );
}

function PublicHome({ houses, lastUpdated, error, toast, setToast, onSuggestionCreated }) {
  const rankedHouses = useMemo(() => [...houses].sort((a, b) => a.rank - b.rank), [houses]);
  const leader = rankedHouses[0];
  const [suggestOpen, setSuggestOpen] = useState(false);

  return (
    <main className="public-shell forest-stage">
      <Atmosphere />
      <div className="forest-backdrop" />
      <div className="mist-layer" />
      <div className="forest-mist" />
      <header className="public-header crest-corner-header">
        <div className="brand-cluster">
          <div className="brand-mark lodge-seal"><TreePine size={24} /></div>
          <div>
            <strong>Black Briar Lodge</strong>
            <span>Appalachian house standings</span>
          </div>
        </div>
        <button className="ghost-button" onClick={() => navigate('/staff')}>Staff Login</button>
      </header>

      {toast && <button className="toast" onClick={() => setToast('')}><Bell size={16} />{toast}</button>}

      <section className="lodge-crest-stage" aria-label="Black Briar house standings">
        <div className="blackbriar-crest">
          <div className="crest-divider crest-divider-vertical" />
          <div className="crest-divider crest-divider-horizontal" />
          <div className="crest-medallion">
            <div className="crest-mark"><KeyRound size={34} /></div>
            <div>
              <p>Black Briar Lodge</p>
              <h1 className="carved-title">House Standings</h1>
              <span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Gathering the ledger...'}</span>
            </div>
          </div>
          {leader && (
            <div className="leader-lantern" aria-label={`Leading house: ${leader.name}`}>
              <Crown size={20} />
              <span>Lantern Lead</span>
              <strong>{leader.name}</strong>
            </div>
          )}
          <section className="crest-quarters">
            {error && <div className="empty-state">{error}</div>}
            {!error && rankedHouses.length === 0 && <div className="empty-state">Loading standings...</div>}
            {rankedHouses.map((house) => <HouseStandingCard key={house.name} house={house} />)}
          </section>
        </div>
      </section>

      <section className="suggestion-band suggestion-drawer forest-drawer">
        <button className="suggest-toggle" onClick={() => setSuggestOpen((open) => !open)}>
          <span>
            <small>Seen something worth honoring?</small>
            <strong>Suggest Points</strong>
          </span>
          <ChevronDown className={suggestOpen ? 'open' : ''} />
        </button>
        {suggestOpen && <SuggestionForm houses={rankedHouses} onCreated={onSuggestionCreated} />}
      </section>
    </main>
  );
}

function StaffLoginPage({ user, setUser }) {
  const defaultLogin = import.meta.env.DEV ? { email: 'teacher@blackbriar.local', password: 'password123' } : { email: '', password: '' };
  const [login, setLogin] = useState(defaultLogin);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate('/dashboard');
  }, [user]);

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', login);
      setAuthToken(res.data.token);
      setUser(res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="staff-shell login-shell">
      <Atmosphere />
      <header className="public-header">
        <button className="ghost-button" onClick={() => navigate('/')}>Back to Standings</button>
      </header>
      <form className="login-card" onSubmit={handleLogin}>
        <div className="brand-mark large"><KeyRound size={32} /></div>
        <p>Staff access</p>
        <h1>Enter the Ledger</h1>
        {error && <div className="error-state">{error}</div>}
        <input value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} placeholder="Email" autoComplete="email" />
        <input type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} placeholder="Password" autoComplete="current-password" />
        <button className="primary-button" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
      </form>
    </main>
  );
}

function ProtectedDashboard({ authChecked, user, houses, events, suggestions, loadPublicData, loadStaffData, onLogout }) {
  const [pointForm, setPointForm] = useState({
    studentName: '',
    houseId: '',
    basePoints: 5,
    isNegative: false,
    category: 'Leadership & Responsibility',
    note: ''
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!authChecked) {
    return <main className="staff-shell"><div className="empty-state">Checking staff access...</div></main>;
  }

  if (!user) {
    return <main className="staff-shell"><div className="empty-state">Redirecting to staff login...</div></main>;
  }

  async function submitPoints(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/points/events', { ...pointForm, basePoints: Number(pointForm.basePoints) });
      setPointForm({ studentName: '', houseId: '', basePoints: 5, isNegative: false, category: 'Leadership & Responsibility', note: '' });
      await Promise.all([loadPublicData(), loadStaffData()]);
      setSuccess('Points recorded and standings refreshed.');
    } catch (err) {
      setError(requestErrorMessage(err, 'Unable to record points. Please try again.'));
    }
  }

  async function approveSuggestion(suggestion) {
    setError('');
    setSuccess('');
    try {
      await api.post(`/suggestions/${suggestion.suggestionId}/approve`, {});
      await Promise.all([loadPublicData(), loadStaffData()]);
      setSuccess('Suggestion approved and standings refreshed.');
    } catch (err) {
      setError(requestErrorMessage(err, 'Unable to approve suggestion. Please try again.'));
    }
  }

  async function rejectSuggestion(suggestion) {
    setError('');
    setSuccess('');
    try {
      await api.post(`/suggestions/${suggestion.suggestionId}/reject`, { rejectionReason: 'Reviewed by staff.' });
      await loadStaffData();
      setSuccess('Suggestion rejected.');
    } catch (err) {
      setError(requestErrorMessage(err, 'Unable to reject suggestion. Please try again.'));
    }
  }

  async function voidEvent(item) {
    setError('');
    setSuccess('');
    try {
      await api.post(`/points/events/${item.eventId}/void`, { voidReason: 'Voided by staff from dashboard.' });
      await Promise.all([loadPublicData(), loadStaffData()]);
      setSuccess('Point event voided and standings refreshed.');
    } catch (err) {
      setError(requestErrorMessage(err, 'Unable to void point event. Please try again.'));
    }
  }

  async function exportCsv(type) {
    setError('');
    setSuccess('');
    try {
      const res = await api.get(`/points/export/${type}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `black-briar-${type}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setSuccess('Export prepared.');
    } catch (err) {
      setError(requestErrorMessage(err, 'Unable to export data. Please try again.'));
    }
  }

  return (
    <main className="staff-shell">
      <Atmosphere />
      <header className="public-header">
        <div className="brand-cluster">
          <div className="brand-mark"><KeyRound size={24} /></div>
          <div>
            <strong>Staff Dashboard</strong>
            <span>{user.name} / {user.role}</span>
          </div>
        </div>
        <div className="header-actions">
          <button className="ghost-button" onClick={() => navigate('/')}>Public View</button>
          <button className="ghost-button" onClick={onLogout}>Logout</button>
        </div>
      </header>
      <section className="operations-grid staff-grid">
        <PointForm houses={houses} form={pointForm} setForm={setPointForm} onSubmit={submitPoints} error={error} success={success} />
        <SuggestionQueue suggestions={suggestions} onApprove={approveSuggestion} onReject={rejectSuggestion} />
        <AuditPanel events={events} isAdmin={user.role === 'admin'} onVoid={voidEvent} onExport={exportCsv} />
      </section>
    </main>
  );
}

function Atmosphere() {
  return (
    <>
      <div className="mist mist-one" />
      <div className="mist mist-two" />
    </>
  );
}

function HouseStandingCard({ house }) {
  const identity = houseIdentities[house.name] || {};
  const Icon = identity.icon || crestIcons[house.crestIcon] || Shield;
  const isLeader = house.rank === 1;
  const houseSlug = house.name.toLowerCase().replace(/\s+house$/, '').replace(/\s+/g, '-');
  return (
    <article
      className={`crest-quarter house-${houseSlug} ${isLeader ? 'leader-glow' : ''}`}
      style={{ '--house': house.colorScheme.primary, '--accent': house.colorScheme.accent, '--secondary': house.colorScheme.secondary }}
      aria-label={`${house.name}, rank ${house.rank}, ${house.totalPoints} points`}
    >
      <div className="quarter-topline">
        <span className="rank-carving">#{house.rank}</span>
        <span className="quarter-icon"><Icon /></span>
      </div>
      <div className="house-banner">
        <div className="standing-name">{house.name}</div>
        <div className="standing-identity">{identity.epithet}</div>
      </div>
      <div className="standing-motif">{identity.motif}</div>
      <div className="house-score" aria-hidden="true">{house.totalPoints}</div>
    </article>
  );
}

function PointForm({ houses, form, setForm, onSubmit, error, success }) {
  const categories = form.isNegative ? negativeCategories : positiveCategories;
  const selectedHouse = houses.find((house) => house.id === form.houseId);
  const scaled = selectedHouse ? scalingTable[selectedHouse.name]?.[Number(form.basePoints)] || 0 : 0;
  const preview = form.isNegative ? -scaled : scaled;
  return (
    <form className="tool-panel" onSubmit={onSubmit}>
      <h2>Record Points</h2>
      {error && <div className="error-state">{error}</div>}
      {success && <div className="success-state">{success}</div>}
      <input value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} placeholder="Student name" required maxLength={80} />
      <select value={form.houseId} onChange={(e) => setForm({ ...form, houseId: e.target.value })} required>
        <option value="">House</option>
        {houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}
      </select>
      <div className="inline-fields">
        <select value={form.basePoints} onChange={(e) => setForm({ ...form, basePoints: Number(e.target.value) })}>
          {basePointValues.map((value) => <option key={value} value={value}>{value} base</option>)}
        </select>
        <label className="checkline">
          <input type="checkbox" checked={form.isNegative} onChange={(e) => setForm({ ...form, isNegative: e.target.checked, category: e.target.checked ? 'Ecosystem Correction' : 'Leadership & Responsibility' })} />
          Subtract
        </label>
      </div>
      <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
        {categories.map((item) => <option key={item}>{item}</option>)}
      </select>
      <div className={`award-preview ${form.isNegative ? 'negative' : ''}`}>
        <span>Scaled result</span>
        <strong>{selectedHouse ? `${preview > 0 ? '+' : ''}${preview}` : 'Select a house'}</strong>
      </div>
      <div className="quick-points">
        {basePointValues.map((value) => (
          <button type="button" key={value} className={Number(form.basePoints) === value ? 'selected' : ''} onClick={() => setForm({ ...form, basePoints: value })}>
            {value}
          </button>
        ))}
      </div>
      <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional note" maxLength={1000} />
      <button className="primary-button">Record points</button>
    </form>
  );
}

function SuggestionForm({ houses, onCreated }) {
  const houseOptions = getSuggestionHouseOptions(houses);
  const [form, setForm] = useState({
    nomineeStudentName: '',
    houseId: '',
    basePoints: 5,
    category: 'Leadership & Responsibility',
    explanation: '',
    nominationType: 'peer',
    submitterName: ''
  });
  const [error, setError] = useState('');

  async function submitSuggestion(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/suggestions', { ...form, basePoints: Number(form.basePoints) });
      setForm({ nomineeStudentName: '', houseId: '', basePoints: 5, category: 'Leadership & Responsibility', explanation: '', nominationType: 'peer', submitterName: '' });
      onCreated();
    } catch (err) {
      setError(requestErrorMessage(err, 'Unable to submit suggestion. Please try again.'));
    }
  }

  return (
    <form className="suggestion-card" onSubmit={submitSuggestion}>
      {error && <div className="error-state">{error}</div>}
      <input value={form.nomineeStudentName} onChange={(e) => setForm({ ...form, nomineeStudentName: e.target.value })} placeholder="Nominee student name" required maxLength={80} />
      <select value={form.houseId} onChange={(e) => setForm({ ...form, houseId: e.target.value })} required>
        <option value="">{houseOptions.length ? 'Nominee house' : 'No houses loaded yet'}</option>
        {houseOptions.map((house) => <option key={house.value} value={house.value}>{house.label}</option>)}
      </select>
      <div className="inline-fields">
        <select value={form.basePoints} onChange={(e) => setForm({ ...form, basePoints: Number(e.target.value) })}>
          {basePointValues.map((value) => <option key={value} value={value}>{value} base</option>)}
        </select>
        <select value={form.nominationType} onChange={(e) => setForm({ ...form, nominationType: e.target.value })}>
          <option value="peer">Peer</option>
          <option value="self">Self</option>
        </select>
      </div>
      <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
        {positiveCategories.map((item) => <option key={item}>{item}</option>)}
      </select>
      <textarea value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} placeholder="What happened?" required maxLength={1000} />
      <input value={form.submitterName} onChange={(e) => setForm({ ...form, submitterName: e.target.value })} placeholder="Your name (optional)" />
      <button className="primary-button">Submit suggestion</button>
    </form>
  );
}

function SuggestionQueue({ suggestions, onApprove, onReject }) {
  return (
    <section className="tool-panel activity">
      <h2>Review Suggestions</h2>
      {suggestions.length === 0 && <div className="empty-state small">No pending suggestions.</div>}
      {suggestions.map((suggestion) => (
        <div className="activity-row" key={suggestion.suggestionId}>
          <strong>{suggestion.nomineeStudentName}</strong>
          <span>{suggestion.houseName} / {suggestion.basePoints} base / {suggestion.category}</span>
          <span>{suggestion.explanation}</span>
          <div className="action-row">
            <button type="button" className="primary-button compact" onClick={() => onApprove(suggestion)}><Check size={15} />Approve</button>
            <button type="button" className="ghost-button compact" onClick={() => onReject(suggestion)}><X size={15} />Reject</button>
          </div>
        </div>
      ))}
    </section>
  );
}

function AuditPanel({ events, isAdmin, onVoid, onExport }) {
  return (
    <section className="tool-panel activity">
      <div className="panel-heading">
        <h2>{isAdmin ? 'Audit Log' : 'Class History'}</h2>
        {isAdmin && (
          <div className="export-actions" aria-label="Export data">
            <button type="button" className="ghost-button compact" onClick={() => onExport('events')}>Events CSV</button>
            <button type="button" className="ghost-button compact" onClick={() => onExport('suggestions')}>Suggestions CSV</button>
            <button type="button" className="ghost-button compact" onClick={() => onExport('houses')}>Houses CSV</button>
          </div>
        )}
      </div>
      {events.length === 0 && <div className="empty-state small">No point events yet.</div>}
      {events.slice(0, 12).map((item) => (
        <div className="activity-row" key={item.eventId}>
          <strong>{item.houseName} {item.awardedPoints > 0 ? '+' : ''}{item.awardedPoints}</strong>
          <span>{item.studentName} / {item.basePoints} base / {item.category}</span>
          <span>{item.note}</span>
          {isAdmin && <span>Awarded by {item.awardedByName || 'staff'} / {item.status}</span>}
          {item.status !== 'voided' && (
            <div className="action-row">
              <button type="button" className="ghost-button compact" onClick={() => onVoid(item)}><RotateCcw size={15} />Void</button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
