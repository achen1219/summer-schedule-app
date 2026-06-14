function minutesSince(earlierHHMM, laterHHMM) {
  const toMin = t => {
    const p = t.split(':').map(Number);
    return p[0] * 60 + p[1];
  };
  return toMin(laterHHMM) - toMin(earlierHHMM);
}

const Alarms = {
  audioCtx: null,
  checkTimer: null,

  ensureAudio() {
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.audioCtx = new AC();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  },

  playChime() {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.35 },
      { freq: 1175, start: 0.18, dur: 0.45 }
    ];
    notes.forEach(note => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = note.freq;
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.3, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.05);
    });
  },

  playRepeating(times) {
    times = times || 3;
    for (let i = 0; i < times; i++) {
      setTimeout(() => this.playChime(), i * 700);
    }
  },

  getPermissionStatus() {
    if (!('Notification' in window)) return 'unsupported';
    return Notification.permission;
  },

  requestPermission() {
    if (!('Notification' in window)) return Promise.resolve('unsupported');
    return Notification.requestPermission();
  },

  notify(activity) {
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    if (!document.hidden) return;
    try {
      new Notification("Time for " + activity.label + "! " + activity.emoji, {
        body: formatTime12(activity.time),
        tag: 'my-day-' + activity.id
      });
    } catch (e) {
      // Notification constructor can fail on some platforms; ignore.
    }
  },

  showOverlay(activity) {
    document.getElementById('alarm-emoji').textContent = activity.emoji;
    document.getElementById('alarm-label').textContent = activity.label;
    document.getElementById('alarm-time').textContent = formatTime12(activity.time);
    document.getElementById('alarm-overlay').classList.remove('hidden');
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 200]);
  },

  hideOverlay() {
    document.getElementById('alarm-overlay').classList.add('hidden');
  },

  trigger(activity) {
    Storage.markTriggered(activity.id);
    this.playRepeating();
    this.showOverlay(activity);
    this.notify(activity);
  },

  check() {
    const nowHHMM = getTimeHHMM();
    const schedule = Storage.getScheduleForToday();
    const triggered = Storage.getTriggered();
    let toShow = null;
    for (const activity of schedule) {
      if (triggered.ids.includes(activity.id)) continue;
      if (activity.time > nowHHMM) continue;
      const diff = minutesSince(activity.time, nowHHMM);
      if (diff <= 2 && !toShow) {
        toShow = activity;
      } else {
        Storage.markTriggered(activity.id);
      }
    }
    if (toShow) this.trigger(toShow);
  },

  start() {
    this.check();
    if (this.checkTimer) clearInterval(this.checkTimer);
    this.checkTimer = setInterval(() => this.check(), 15000);
  },

  init() {
    const unlock = () => {
      this.ensureAudio();
      document.removeEventListener('click', unlock);
      document.removeEventListener('touchstart', unlock);
    };
    document.addEventListener('click', unlock);
    document.addEventListener('touchstart', unlock);

    document.getElementById('alarm-dismiss').addEventListener('click', () => {
      this.hideOverlay();
    });
  }
};
