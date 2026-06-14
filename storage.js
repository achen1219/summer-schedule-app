const STORAGE_KEY = 'mySummerDay.v1';

const AVATARS = ['🦄','🐶','🐱','🦁','🐼','🦊','🐸','🐵','🦋','🌟','🚀','🦖','🐧','🐢','🌈','🍕'];

const COLORS = ['#FF6B6B','#4ECDC4','#FFD93D','#6C5CE7','#00B894','#FF9F43','#FD79A8','#54A0FF'];

const ACTIVITY_EMOJIS = ['🍳','🥪','🍎','🦷','🛏️','📚','✏️','🎨','🧩','🎮','⚽','🏀','🚴','🏊','🎵','🎸','🧹','🧸','🐶','🌳','☀️','🌙','🛁','🪥','🎒','💻','📺','🍽️','🧘','🥗','🚶','😴'];

const DAY_KEYS = ['sun','mon','tue','wed','thu','fri','sat'];
const DAY_LABELS = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
const DAY_LABELS_SHORT = { sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' };

const DEFAULT_TEMPLATE = [
  { id: 'd1', time: '08:00', emoji: '🍳', label: 'Breakfast' },
  { id: 'd2', time: '09:00', emoji: '📚', label: 'Reading Time' },
  { id: 'd3', time: '10:30', emoji: '🎨', label: 'Free Play' },
  { id: 'd4', time: '12:00', emoji: '🍽️', label: 'Lunch' },
  { id: 'd5', time: '15:00', emoji: '⚽', label: 'Outside Time' },
  { id: 'd6', time: '18:00', emoji: '🍽️', label: 'Dinner' },
  { id: 'd7', time: '19:30', emoji: '🛁', label: 'Bath Time' },
  { id: 'd8', time: '20:00', emoji: '🛏️', label: 'Bedtime' }
];

function genId() {
  return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getDayKey(date) {
  date = date || new Date();
  return DAY_KEYS[date.getDay()];
}

function getTimeHHMM(date) {
  date = date || new Date();
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

function formatTime12(hhmm) {
  const parts = hhmm.split(':');
  let h = Number(parts[0]);
  const m = Number(parts[1]);
  const period = h >= 12 ? 'PM' : 'AM';
  let h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return h12 + ':' + String(m).padStart(2, '0') + ' ' + period;
}

function sortByTime(list) {
  return list.slice().sort((a, b) => a.time.localeCompare(b.time));
}

// Given a sorted schedule and the current "HH:MM" time, find the current
// activity (last one whose time has passed) and the next upcoming one.
function getScheduleStatus(schedule, nowHHMM) {
  let current = null;
  let next = null;
  for (let i = 0; i < schedule.length; i++) {
    if (schedule[i].time <= nowHHMM) {
      current = schedule[i];
    } else {
      next = schedule[i];
      break;
    }
  }
  return { current, next };
}

const Storage = {
  _data: null,

  getDefaultData() {
    return {
      profile: { name: '', avatar: AVATARS[0], color: COLORS[1] },
      everyday: DEFAULT_TEMPLATE.map(a => Object.assign({}, a)),
      overrides: { sun: null, mon: null, tue: null, wed: null, thu: null, fri: null, sat: null },
      triggered: { date: '', ids: [] },
      completions: { date: '', ids: [] }
    };
  },

  load() {
    if (this._data) return this._data;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        this._data = JSON.parse(raw);
      }
    } catch (e) {
      this._data = null;
    }
    if (!this._data) {
      this._data = this.getDefaultData();
    }
    // Backfill any missing top-level keys for safety.
    const defaults = this.getDefaultData();
    for (const key of Object.keys(defaults)) {
      if (!(key in this._data)) this._data[key] = defaults[key];
    }
    return this._data;
  },

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
  },

  hasProfile() {
    const data = this.load();
    return !!(data.profile && data.profile.name && data.profile.name.trim());
  },

  getProfile() {
    return this.load().profile;
  },

  setProfile(profile) {
    const data = this.load();
    data.profile = Object.assign({}, data.profile, profile);
    this.save();
  },

  getEveryday() {
    return sortByTime(this.load().everyday);
  },

  setEveryday(list) {
    const data = this.load();
    data.everyday = list;
    this.save();
  },

  // Returns the override list for a day, or null if it follows "everyday".
  getOverride(dayKey) {
    const list = this.load().overrides[dayKey];
    return list ? sortByTime(list) : null;
  },

  setOverride(dayKey, list) {
    const data = this.load();
    data.overrides[dayKey] = list;
    this.save();
  },

  // The schedule actually used for a given day key (override, or everyday).
  getScheduleForDay(dayKey) {
    const override = this.getOverride(dayKey);
    return override || this.getEveryday();
  },

  getScheduleForToday() {
    return this.getScheduleForDay(getDayKey());
  },

  addActivity(dayKey, activity) {
    activity.id = genId();
    if (dayKey === 'everyday') {
      const list = this.load().everyday;
      list.push(activity);
      this.setEveryday(list);
    } else {
      let list = this.load().overrides[dayKey];
      if (!list) list = this.getEveryday().map(a => Object.assign({}, a));
      list.push(activity);
      this.setOverride(dayKey, list);
    }
  },

  updateActivity(dayKey, activity) {
    if (dayKey === 'everyday') {
      const list = this.load().everyday;
      const idx = list.findIndex(a => a.id === activity.id);
      if (idx !== -1) list[idx] = activity;
      this.setEveryday(list);
    } else {
      const list = this.load().overrides[dayKey];
      if (!list) return;
      const idx = list.findIndex(a => a.id === activity.id);
      if (idx !== -1) list[idx] = activity;
      this.setOverride(dayKey, list);
    }
  },

  deleteActivity(dayKey, activityId) {
    if (dayKey === 'everyday') {
      const list = this.load().everyday.filter(a => a.id !== activityId);
      this.setEveryday(list);
    } else {
      const list = this.load().overrides[dayKey];
      if (!list) return;
      this.setOverride(dayKey, list.filter(a => a.id !== activityId));
    }
  },

  // Clone "everyday" into this day's overrides so it can be edited independently.
  customizeDay(dayKey) {
    const clone = this.getEveryday().map(a => Object.assign({}, a));
    this.setOverride(dayKey, clone);
  },

  // Drop this day's custom schedule and fall back to "everyday".
  clearOverride(dayKey) {
    this.setOverride(dayKey, null);
  },

  getTriggered() {
    const data = this.load();
    const today = new Date().toISOString().slice(0, 10);
    if (data.triggered.date !== today) {
      data.triggered = { date: today, ids: [] };
      this.save();
    }
    return data.triggered;
  },

  markTriggered(activityId) {
    const triggered = this.getTriggered();
    if (!triggered.ids.includes(activityId)) {
      triggered.ids.push(activityId);
      this.save();
    }
  },

  getCompletions() {
    const data = this.load();
    const today = new Date().toISOString().slice(0, 10);
    if (data.completions.date !== today) {
      data.completions = { date: today, ids: [] };
      this.save();
    }
    return data.completions;
  },

  isComplete(activityId) {
    return this.getCompletions().ids.includes(activityId);
  },

  toggleComplete(activityId) {
    const completions = this.getCompletions();
    const idx = completions.ids.indexOf(activityId);
    if (idx === -1) {
      completions.ids.push(activityId);
    } else {
      completions.ids.splice(idx, 1);
    }
    this.save();
    return completions.ids.includes(activityId);
  },

  reset() {
    localStorage.removeItem(STORAGE_KEY);
    this._data = null;
  }
};
