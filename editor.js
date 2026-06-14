const Editor = {
  currentDay: 'everyday',
  editingActivity: null,
  selectedEmoji: ACTIVITY_EMOJIS[0],

  init() {
    this.renderDayTabs();
    this.selectDay('everyday');

    document.getElementById('btn-customize-day').addEventListener('click', () => {
      Storage.customizeDay(this.currentDay);
      this.render();
    });

    document.getElementById('btn-use-everyday').addEventListener('click', () => {
      if (confirm('Switch back to your Everyday Schedule for this day? Anything special you added just for this day will be lost.')) {
        Storage.clearOverride(this.currentDay);
        this.render();
      }
    });

    document.getElementById('btn-add-activity').addEventListener('click', () => {
      this.openActivityModal(null);
    });

    document.getElementById('activity-cancel').addEventListener('click', () => {
      this.closeActivityModal();
    });

    document.getElementById('activity-save').addEventListener('click', () => {
      this.saveActivity();
    });

    document.getElementById('activity-delete').addEventListener('click', () => {
      this.deleteActivity();
    });
  },

  renderDayTabs() {
    const container = document.getElementById('day-tabs');
    container.innerHTML = '';
    container.appendChild(this.makeTab('everyday', 'Everyday'));
    DAY_KEYS.forEach(key => {
      container.appendChild(this.makeTab(key, DAY_LABELS_SHORT[key]));
    });
  },

  makeTab(key, label) {
    const btn = document.createElement('button');
    btn.className = 'day-tab';
    btn.textContent = label;
    btn.dataset.day = key;
    btn.addEventListener('click', () => this.selectDay(key));
    return btn;
  },

  selectDay(key) {
    this.currentDay = key;
    document.querySelectorAll('.day-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.day === key);
    });
    this.render();
  },

  render() {
    const note = document.getElementById('editor-day-note');
    const customizeBtn = document.getElementById('btn-customize-day');
    const useEverydayBtn = document.getElementById('btn-use-everyday');
    const addBtn = document.getElementById('btn-add-activity');
    const listEl = document.getElementById('editor-list');

    let schedule;
    let editable;

    if (this.currentDay === 'everyday') {
      schedule = Storage.getEveryday();
      editable = true;
      note.textContent = "This is your everyday plan. It repeats every day unless a specific day below is customized.";
      customizeBtn.classList.add('hidden');
      useEverydayBtn.classList.add('hidden');
    } else {
      const override = Storage.getOverride(this.currentDay);
      if (override) {
        schedule = override;
        editable = true;
        note.textContent = DAY_LABELS[this.currentDay] + ' has its own special schedule.';
        customizeBtn.classList.add('hidden');
        useEverydayBtn.classList.remove('hidden');
      } else {
        schedule = Storage.getEveryday();
        editable = false;
        note.textContent = 'Following your Everyday plan. Tap below to make ' + DAY_LABELS[this.currentDay] + ' different.';
        customizeBtn.classList.remove('hidden');
        useEverydayBtn.classList.add('hidden');
      }
    }

    addBtn.classList.toggle('hidden', !editable);

    listEl.innerHTML = '';
    if (schedule.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = "No activities yet. Tap “+ Add Activity” to start building the day!";
      listEl.appendChild(empty);
      return;
    }

    schedule.forEach(activity => {
      listEl.appendChild(this.renderItem(activity, editable));
    });
  },

  renderItem(activity, editable) {
    const item = document.createElement('div');
    item.className = 'editor-item';

    const emoji = document.createElement('div');
    emoji.className = 'editor-item-emoji';
    emoji.textContent = activity.emoji;
    item.appendChild(emoji);

    const text = document.createElement('div');
    text.className = 'editor-item-text';
    const label = document.createElement('div');
    label.className = 'timeline-label';
    label.textContent = activity.label;
    const time = document.createElement('div');
    time.className = 'timeline-time';
    time.textContent = formatTime12(activity.time);
    text.appendChild(label);
    text.appendChild(time);
    item.appendChild(text);

    if (editable) {
      const controls = document.createElement('div');
      controls.className = 'editor-item-controls';
      const editBtn = document.createElement('button');
      editBtn.className = 'icon-btn';
      editBtn.textContent = '✏️';
      editBtn.title = 'Edit';
      editBtn.addEventListener('click', () => this.openActivityModal(activity));
      controls.appendChild(editBtn);
      item.appendChild(controls);
    }

    return item;
  },

  openActivityModal(activity) {
    this.editingActivity = activity;
    document.getElementById('activity-modal-title').textContent = activity ? 'Edit Activity' : 'Add Activity';
    document.getElementById('activity-label').value = activity ? activity.label : '';
    document.getElementById('activity-time').value = activity ? activity.time : '';
    document.getElementById('activity-delete').classList.toggle('hidden', !activity);

    this.selectedEmoji = activity ? activity.emoji : ACTIVITY_EMOJIS[0];
    this.renderEmojiGrid();

    document.getElementById('activity-modal').classList.remove('hidden');
  },

  closeActivityModal() {
    document.getElementById('activity-modal').classList.add('hidden');
    this.editingActivity = null;
  },

  renderEmojiGrid() {
    const container = document.getElementById('activity-emoji-grid');
    container.innerHTML = '';
    ACTIVITY_EMOJIS.forEach(emoji => {
      const btn = document.createElement('button');
      btn.className = 'emoji-btn' + (emoji === this.selectedEmoji ? ' selected' : '');
      btn.textContent = emoji;
      btn.addEventListener('click', () => {
        this.selectedEmoji = emoji;
        container.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
      container.appendChild(btn);
    });
  },

  saveActivity() {
    const label = document.getElementById('activity-label').value.trim();
    const time = document.getElementById('activity-time').value;
    if (!label || !time) {
      alert('Please give it a name and a time.');
      return;
    }
    const activity = { label, time, emoji: this.selectedEmoji };
    if (this.editingActivity) {
      activity.id = this.editingActivity.id;
      Storage.updateActivity(this.currentDay, activity);
    } else {
      Storage.addActivity(this.currentDay, activity);
    }
    this.closeActivityModal();
    this.render();
    if (window.App && App.refreshToday) App.refreshToday();
  },

  deleteActivity() {
    if (!this.editingActivity) return;
    if (confirm('Delete "' + this.editingActivity.label + '"?')) {
      Storage.deleteActivity(this.currentDay, this.editingActivity.id);
      this.closeActivityModal();
      this.render();
      if (window.App && App.refreshToday) App.refreshToday();
    }
  }
};
