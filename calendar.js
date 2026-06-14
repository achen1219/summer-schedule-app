const ICS_DAY_CODES = { sun: 'SU', mon: 'MO', tue: 'TU', wed: 'WE', thu: 'TH', fri: 'FR', sat: 'SA' };

function icsPad(n) {
  return String(n).padStart(2, '0');
}

function escapeICS(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function icsTimestampUTC(date) {
  return date.getUTCFullYear() + icsPad(date.getUTCMonth() + 1) + icsPad(date.getUTCDate()) + 'T' +
    icsPad(date.getUTCHours()) + icsPad(date.getUTCMinutes()) + icsPad(date.getUTCSeconds()) + 'Z';
}

const Calendar = {
  // Group identical activities (same time/emoji/label) across the week so a
  // routine that repeats every day becomes one daily-recurring event, while
  // day-specific activities become weekly events on just those days.
  buildGroups() {
    const groups = {};
    DAY_KEYS.forEach(dayKey => {
      const schedule = Storage.getScheduleForDay(dayKey);
      schedule.forEach(activity => {
        const key = activity.time + '|' + activity.emoji + '|' + activity.label;
        if (!groups[key]) {
          groups[key] = { time: activity.time, emoji: activity.emoji, label: activity.label, days: [] };
        }
        groups[key].days.push(dayKey);
      });
    });
    return Object.values(groups);
  },

  buildICS() {
    const groups = this.buildGroups();
    const now = new Date();
    const datePart = now.getFullYear() + icsPad(now.getMonth() + 1) + icsPad(now.getDate());
    const stamp = icsTimestampUTC(now);

    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My Summer Day//EN', 'CALSCALE:GREGORIAN'];

    groups.forEach((g, idx) => {
      const hh = Number(g.time.slice(0, 2));
      const mm = Number(g.time.slice(3, 5));
      const dtStart = datePart + 'T' + icsPad(hh) + icsPad(mm) + '00';
      let endH = hh;
      let endM = mm + 15;
      if (endM >= 60) { endM -= 60; endH += 1; }
      if (endH >= 24) endH -= 24;
      const dtEnd = datePart + 'T' + icsPad(endH) + icsPad(endM) + '00';

      const rrule = g.days.length === 7
        ? 'RRULE:FREQ=DAILY'
        : 'RRULE:FREQ=WEEKLY;BYDAY=' + g.days.map(d => ICS_DAY_CODES[d]).join(',');

      lines.push(
        'BEGIN:VEVENT',
        'UID:my-summer-day-' + idx + '-' + now.getTime() + '@local',
        'DTSTAMP:' + stamp,
        'DTSTART:' + dtStart,
        'DTEND:' + dtEnd,
        rrule,
        'SUMMARY:' + escapeICS(g.emoji + ' ' + g.label),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:' + escapeICS('Time for ' + g.label + '!'),
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  },

  export() {
    const ics = this.buildICS();
    const profile = Storage.getProfile();
    const namePart = (profile.name || 'my').replace(/[^a-z0-9]/gi, '') || 'my';
    const dataUri = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);

    const a = document.createElement('a');
    a.href = dataUri;
    a.download = namePart + '-schedule.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
};
