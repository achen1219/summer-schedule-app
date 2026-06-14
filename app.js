function shadeColor(hex, percent) {
  const num = parseInt(hex.slice(1), 16);
  let r = (num >> 16) + percent;
  let g = ((num >> 8) & 0x00FF) + percent;
  let b = (num & 0x0000FF) + percent;
  r = Math.max(Math.min(255, r), 0);
  g = Math.max(Math.min(255, g), 0);
  b = Math.max(Math.min(255, b), 0);
  return '#' + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
}

function getContrastColor(hex) {
  const num = parseInt(hex.slice(1), 16);
  const r = (num >> 16) & 0xFF;
  const g = (num >> 8) & 0xFF;
  const b = num & 0xFF;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#2D3436' : '#FFFFFF';
}

function formatCountdown(nowHHMM, targetHHMM) {
  const diff = minutesSince(nowHHMM, targetHHMM);
  if (diff <= 0) return '現在';
  if (diff < 60) return diff + ' 分鐘後';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return h + ' 小時' + (m ? ' ' + m + ' 分鐘' : '') + '後';
}

const App = {
  setupAvatar: AVATARS[0],
  setupColor: COLORS[0],
  settingsAvatar: AVATARS[0],
  settingsColor: COLORS[0],
  _tickStarted: false,

  init() {
    Alarms.init();
    Editor.init();
    this.initNav();
    this.initSetupScreen();
    this.initSettingsScreen();

    if (Storage.hasProfile()) {
      this.startMainApp();
    } else {
      this.showScreen('setup');
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Storage.hasProfile()) {
        this.renderToday();
        Alarms.check();
      }
    });
  },

  startMainApp() {
    this.applyTheme();
    this.showScreen('today');
    this.renderToday();
    Alarms.start();
    if (!this._tickStarted) {
      setInterval(() => this.renderToday(), 15000);
      this._tickStarted = true;
    }
  },

  applyTheme() {
    const profile = Storage.getProfile();
    const root = document.documentElement.style;
    root.setProperty('--accent', profile.color);
    root.setProperty('--accent-dark', shadeColor(profile.color, -30));
    root.setProperty('--on-accent', getContrastColor(profile.color));
  },

  showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-' + name).classList.add('active');
  },

  initNav() {
    document.getElementById('btn-open-editor').addEventListener('click', () => {
      this.showScreen('editor');
      Editor.render();
    });
    document.getElementById('editor-back').addEventListener('click', () => {
      this.showScreen('today');
      this.renderToday();
    });
    document.getElementById('btn-open-settings').addEventListener('click', () => {
      this.openSettings();
    });
    document.getElementById('settings-back').addEventListener('click', () => {
      this.showScreen('today');
      this.renderToday();
    });
  },

  renderEmojiGridGeneric(containerId, options, selected, onSelect) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    options.forEach(emoji => {
      const btn = document.createElement('button');
      btn.className = 'emoji-btn' + (emoji === selected ? ' selected' : '');
      btn.textContent = emoji;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        onSelect(emoji);
      });
      container.appendChild(btn);
    });
  },

  renderColorGrid(containerId, selected, onSelect) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    COLORS.forEach(color => {
      const btn = document.createElement('button');
      btn.className = 'color-swatch' + (color === selected ? ' selected' : '');
      btn.style.background = color;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.color-swatch').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        onSelect(color);
      });
      container.appendChild(btn);
    });
  },

  initSetupScreen() {
    this.setupAvatar = AVATARS[0];
    this.setupColor = COLORS[0];
    this.renderEmojiGridGeneric('avatar-grid', AVATARS, this.setupAvatar, (e) => { this.setupAvatar = e; });
    this.renderColorGrid('color-grid', this.setupColor, (c) => { this.setupColor = c; });

    document.getElementById('setup-done').addEventListener('click', () => {
      const name = document.getElementById('setup-name').value.trim();
      if (!name) {
        alert('請先輸入你的名字！');
        return;
      }
      Storage.setProfile({ name, avatar: this.setupAvatar, color: this.setupColor });
      this.startMainApp();
    });
  },

  initSettingsScreen() {
    document.getElementById('btn-test-sound').addEventListener('click', () => {
      Alarms.playChime();
    });

    document.getElementById('btn-enable-notifications').addEventListener('click', () => {
      Alarms.requestPermission().then(() => this.updateNotificationStatus());
    });

    document.getElementById('btn-add-to-calendar').addEventListener('click', () => {
      Calendar.export();
    });

    document.getElementById('btn-save-settings').addEventListener('click', () => {
      const name = document.getElementById('settings-name').value.trim();
      if (!name) {
        alert('請先輸入你的名字！');
        return;
      }
      Storage.setProfile({ name, avatar: this.settingsAvatar, color: this.settingsColor });
      this.applyTheme();
      this.showScreen('today');
      this.renderToday();
    });

    document.getElementById('btn-reset-profile').addEventListener('click', () => {
      if (confirm('這會清除這台裝置上的名字、時間表和設定。你確定嗎？')) {
        Storage.reset();
        location.reload();
      }
    });
  },

  openSettings() {
    const profile = Storage.getProfile();
    document.getElementById('settings-name').value = profile.name;
    this.settingsAvatar = profile.avatar;
    this.settingsColor = profile.color;
    this.renderEmojiGridGeneric('settings-avatar-grid', AVATARS, profile.avatar, (e) => { this.settingsAvatar = e; });
    this.renderColorGrid('settings-color-grid', profile.color, (c) => { this.settingsColor = c; });
    this.updateNotificationStatus();
    this.showScreen('settings');
  },

  updateNotificationStatus() {
    const status = Alarms.getPermissionStatus();
    const el = document.getElementById('notification-status');
    const btn = document.getElementById('btn-enable-notifications');
    if (status === 'granted') {
      el.textContent = '✅ 提醒已經開啟。';
      btn.classList.add('hidden');
    } else if (status === 'denied') {
      el.textContent = '🔇 提醒被封鎖了，你可以到瀏覽器設定中開啟它。';
      btn.classList.add('hidden');
    } else if (status === 'unsupported') {
      el.textContent = '';
      btn.classList.add('hidden');
    } else {
      el.textContent = "開啟這個功能，這樣即使 App 在背景執行，也能跳出提醒。";
      btn.classList.remove('hidden');
    }
  },

  refreshToday() {
    if (Storage.hasProfile()) this.renderToday();
  },

  renderToday() {
    const profile = Storage.getProfile();
    document.getElementById('today-avatar').textContent = profile.avatar;
    document.getElementById('today-name').textContent = profile.name;

    const now = new Date();
    const nowHHMM = getTimeHHMM(now);

    document.getElementById('clock-time').textContent = formatTime12(nowHHMM);
    document.getElementById('clock-date').textContent = now.toLocaleDateString('zh-TW', { weekday: 'long', month: 'long', day: 'numeric' });

    const schedule = Storage.getScheduleForToday();
    const status = getScheduleStatus(schedule, nowHHMM);
    const current = status.current;
    const next = status.next;

    if (current) {
      document.getElementById('now-emoji').textContent = current.emoji;
      document.getElementById('now-label').textContent = current.label;
      document.getElementById('now-time').textContent = formatTime12(current.time) + ' 開始';
    } else {
      document.getElementById('now-emoji').textContent = '🌅';
      document.getElementById('now-label').textContent = '還沒開始，先享受早晨時光吧！';
      document.getElementById('now-time').textContent = '';
    }

    const nextCard = document.getElementById('next-card');
    if (next) {
      document.getElementById('next-emoji').textContent = next.emoji;
      document.getElementById('next-label').textContent = next.label;
      document.getElementById('next-countdown').textContent = formatCountdown(nowHHMM, next.time) + ' • ' + formatTime12(next.time);
      nextCard.classList.remove('hidden');
    } else {
      nextCard.classList.add('hidden');
    }

    const completedCount = schedule.filter(a => Storage.isComplete(a.id)).length;
    const total = schedule.length;
    const pct = total ? Math.round((completedCount / total) * 100) : 0;
    document.getElementById('progress-fill').style.width = pct + '%';
    const progressText = document.getElementById('progress-text');
    if (total === 0) {
      progressText.textContent = '';
    } else if (completedCount === total) {
      progressText.textContent = '🎉 今天的事情都完成了！' + profile.name + ' 太棒了！';
    } else {
      progressText.textContent = '今天完成了 ' + completedCount + ' / ' + total + ' 項';
    }

    const timeline = document.getElementById('timeline');
    timeline.innerHTML = '';
    if (schedule.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = '今天還沒有安排活動。點選 🗓️ 來建立你的時間表吧！';
      timeline.appendChild(empty);
      return;
    }

    schedule.forEach(activity => {
      const isComplete = Storage.isComplete(activity.id);
      const item = document.createElement('div');
      item.className = 'timeline-item';
      if (isComplete) {
        item.classList.add('is-complete');
      } else if (current && activity.id === current.id) {
        item.classList.add('is-now');
      } else if (activity.time < nowHHMM) {
        item.classList.add('is-done');
      }

      const check = document.createElement('div');
      check.className = 'timeline-check' + (isComplete ? ' checked' : '');
      check.textContent = isComplete ? '✓' : '';
      item.appendChild(check);

      const emoji = document.createElement('div');
      emoji.className = 'timeline-emoji';
      emoji.textContent = activity.emoji;
      item.appendChild(emoji);

      const text = document.createElement('div');
      text.className = 'timeline-text';
      const label = document.createElement('div');
      label.className = 'timeline-label';
      label.textContent = activity.label;
      const time = document.createElement('div');
      time.className = 'timeline-time';
      time.textContent = formatTime12(activity.time);
      text.appendChild(label);
      text.appendChild(time);
      item.appendChild(text);

      if (!isComplete && current && activity.id === current.id) {
        const badge = document.createElement('div');
        badge.className = 'timeline-badge';
        badge.textContent = '現在';
        item.appendChild(badge);
      }

      item.addEventListener('click', () => {
        Storage.toggleComplete(activity.id);
        this.renderToday();
      });

      timeline.appendChild(item);
    });
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
