/* LIFORA All-in-One Upgrade — additive module, Capacitor 6 compatible */
(function () {
  'use strict';
  var DB_NAME = 'lifora-local-vault';
  var DB_VERSION = 1;
  var dbPromise = null;
  var userKey = function () { return window.liforaCurrentUid || 'guest'; };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); }); };
  var records = function () { return typeof window.liforaGetRecords === 'function' ? window.liforaGetRecords() : []; };
  var monthKey = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  var budgetKey = function () { return 'lifora_monthly_budget_' + userKey() + '_' + monthKey(); };

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('documents')) {
          var store = db.createObjectStore('documents', { keyPath: 'id' });
          store.createIndex('userKey', 'userKey', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('Local document storage could not be opened.')); };
    });
    return dbPromise;
  }

  function vaultRequest(mode, action) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('documents', mode);
        var req = action(tx.objectStore('documents'));
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
        tx.onabort = function () { reject(tx.error || new Error('Storage transaction failed.')); };
      });
    });
  }

  function addStyles() {
    if ($('liforaUpgradeStyles')) return;
    var style = document.createElement('style');
    style.id = 'liforaUpgradeStyles';
    style.textContent = [
      '.upgrade-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}',
      '.upgrade-card{background:linear-gradient(145deg,#1c2029,#11151c);border:1px solid rgba(220,190,130,.17);border-radius:18px;padding:15px;min-width:0}',
      '.upgrade-card h4{margin:0 0 8px;color:#f2dfb5;font:600 18px Georgia,serif}',
      '.upgrade-muted{color:#9ca3b1;font-size:12px;line-height:1.55}',
      '.upgrade-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}',
      '.upgrade-row .field{min-width:0;flex:1}',
      '.upgrade-list{margin-top:12px;border-top:1px solid rgba(220,190,130,.12)}',
      '.upgrade-doc{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid rgba(220,190,130,.1)}',
      '.upgrade-doc b{display:block;color:#eee2c8;font-size:13px;overflow-wrap:anywhere}',
      '.upgrade-doc small{color:#9ca3b1;font-size:10px}',
      '.upgrade-progress{height:8px;border-radius:99px;background:#272b34;overflow:hidden;margin:12px 0 6px}',
      '.upgrade-progress span{display:block;height:100%;background:linear-gradient(90deg,#a77d39,#f0d18b);width:0}',
      '.upgrade-note{font-size:10px;color:#898f9b;margin-top:10px;line-height:1.5}',
      '@media(max-width:620px){.upgrade-grid{grid-template-columns:1fr}}'
    ].join('');
    document.head.appendChild(style);
  }

  function mount() {
    if (!$('appView') || $('liforaUpgradePanel')) return;
    addStyles();
    var panel = document.createElement('section');
    panel.className = 'panel';
    panel.id = 'liforaUpgradePanel';
    panel.innerHTML =
      '<div class="section-head" style="margin-top:0"><div><span class="eyebrow">LIFORA PLUS TOOLS</span><h3 style="margin:5px 0 0">Smart Life Center</h3></div><span class="pill">NEW</span></div>' +
      '<div class="upgrade-grid">' +
        '<div class="upgrade-card"><h4>Monthly Budget Planner</h4><div class="upgrade-muted">Set a monthly spending target and track your Expense records against it.</div>' +
          '<div class="upgrade-row"><input class="field" id="liforaBudgetInput" type="number" min="1" step="1" inputmode="numeric" placeholder="Monthly budget ₹"><button class="btn" id="liforaBudgetSave" type="button">Save</button></div>' +
          '<div class="upgrade-progress"><span id="liforaBudgetBar"></span></div><div class="upgrade-muted" id="liforaBudgetSummary">Add a monthly budget to see your progress.</div></div>' +
        '<div class="upgrade-card"><h4>Smart Reminders</h4><div class="upgrade-muted">Schedule Android notifications for reminders you create in LIFORA.</div>' +
          '<div class="upgrade-row"><button class="btn" id="liforaEnableNotifications" type="button">Enable Notifications</button></div><div class="upgrade-muted" id="liforaNotificationStatus" role="status">Permission is requested only when you tap Enable.</div></div>' +
      '</div>' +
      '<div class="upgrade-card" style="margin-top:12px"><h4>Personal Document Vault</h4><div class="upgrade-muted">Keep a local copy of important files on this device. Add PDF or image files up to 8 MB each.</div>' +
        '<div class="upgrade-row"><input class="field" id="liforaDocTitle" maxlength="80" placeholder="Document name"><select class="field" id="liforaDocCategory"><option>Personal ID</option><option>Education</option><option>Vehicle</option><option>Insurance</option><option>Medical</option><option>Property</option><option>Other</option></select></div>' +
        '<div class="upgrade-row"><input class="field" id="liforaDocFile" type="file" accept="application/pdf,image/*"><button class="btn" id="liforaDocSave" type="button">Save Document</button></div>' +
        '<div class="upgrade-list" id="liforaDocList"><div class="empty">Loading your local documents…</div></div>' +
        '<div class="upgrade-note">Privacy note: these attachments are stored only in this app on this device. They are not uploaded to Firebase cloud backup and are not encrypted by this feature. Protect your phone and do not store files you cannot safely keep on this device.</div>' +
      '</div>';
    var support = $('supportPanel');
    if (support && support.parentNode) support.parentNode.insertBefore(panel, support);
    else $('appView').querySelector('.wrap').appendChild(panel);
    $('liforaBudgetSave').addEventListener('click', saveBudget);
    $('liforaEnableNotifications').addEventListener('click', enableNativeNotifications);
    $('liforaDocSave').addEventListener('click', saveDocument);
    refreshBudget();
    refreshDocuments();
  }

  function getMonthExpenses() {
    var m = monthKey();
    return records().filter(function (r) {
      return r.type === 'Expense' && String(r.date || '').slice(0, 7) === m;
    }).reduce(function (sum, r) { return sum + (Number(r.amount) || 0); }, 0);
  }

  function formatMoney(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function refreshBudget() {
    if (!$('liforaBudgetInput')) return;
    var saved = Number(localStorage.getItem(budgetKey())) || 0;
    var spent = getMonthExpenses();
    var remaining = saved - spent;
    if (saved > 0) $('liforaBudgetInput').value = String(saved);
    $('liforaBudgetBar').style.width = (saved > 0 ? Math.min(100, spent / saved * 100) : 0) + '%';
    $('liforaBudgetSummary').textContent = saved > 0
      ? formatMoney(spent) + ' spent of ' + formatMoney(saved) + ' · ' + (remaining >= 0 ? formatMoney(remaining) + ' remaining' : formatMoney(Math.abs(remaining)) + ' over budget')
      : 'Add a monthly budget to see your progress.';
  }

  function saveBudget() {
    var amount = Number($('liforaBudgetInput').value);
    if (!Number.isFinite(amount) || amount <= 0) {
      if (typeof window.toast === 'function') window.toast('Enter a valid monthly budget.');
      return;
    }
    localStorage.setItem(budgetKey(), String(amount));
    refreshBudget();
    if (typeof window.toast === 'function') window.toast('Monthly budget saved on this device.');
  }

  function refreshDocuments() {
    if (!$('liforaDocList')) return;
    vaultRequest('readonly', function (store) { return store.index('userKey').getAll(userKey()); })
      .then(function (items) {
        items.sort(function (a, b) { return b.createdAt - a.createdAt; });
        if (!items.length) {
          $('liforaDocList').innerHTML = '<div class="empty">No documents saved yet.</div>';
          return;
        }
        $('liforaDocList').innerHTML = items.map(function (doc) {
          return '<div class="upgrade-doc"><div style="min-width:0"><b>' + esc(doc.title) + '</b><small>' + esc(doc.category) + ' · ' + esc(new Date(doc.createdAt).toLocaleDateString()) + ' · ' + esc(doc.fileName) + '</small></div><div class="tools"><button class="btn ghost" type="button" data-open-doc="' + esc(doc.id) + '" style="padding:6px 9px;font-size:11px">Open</button><button class="btn danger" type="button" data-delete-doc="' + esc(doc.id) + '" style="padding:6px 9px;font-size:11px">Delete</button></div></div>';
        }).join('');
        Array.prototype.forEach.call($('liforaDocList').querySelectorAll('[data-open-doc]'), function (button) {
          button.addEventListener('click', function () { openDocument(button.getAttribute('data-open-doc')); });
        });
        Array.prototype.forEach.call($('[id="liforaDocList"]').querySelectorAll('[data-delete-doc]'), function (button) {
          button.addEventListener('click', function () { deleteDocument(button.getAttribute('data-delete-doc')); });
        });
      })
      .catch(function () { $('liforaDocList').innerHTML = '<div class="empty">Local document storage is unavailable on this device.</div>'; });
  }

  function saveDocument() {
    var fileInput = $('liforaDocFile');
    var file = fileInput && fileInput.files && fileInput.files[0];
    var title = $('liforaDocTitle').value.trim();
    if (!file) { if (window.toast) window.toast('Choose a PDF or image first.'); return; }
    if (!file.type || !(file.type === 'application/pdf' || file.type.indexOf('image/') === 0)) {
      if (window.toast) window.toast('Only PDF and image files are supported.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      if (window.toast) window.toast('Choose a file smaller than 8 MB.');
      return;
    }
    var item = {
      id: 'doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      userKey: userKey(),
      title: title || file.name,
      category: $('liforaDocCategory').value,
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
      createdAt: Date.now(),
      blob: file
    };
    vaultRequest('readwrite', function (store) { return store.add(item); })
      .then(function () {
        $('liforaDocTitle').value = '';
        fileInput.value = '';
        refreshDocuments();
        if (window.toast) window.toast('Document saved on this device.');
      })
      .catch(function () { if (window.toast) window.toast('Could not save this file. Try a smaller file.'); });
  }

  function openDocument(id) {
    vaultRequest('readonly', function (store) { return store.get(id); }).then(function (doc) {
      if (!doc || doc.userKey !== userKey()) return;
      var url = URL.createObjectURL(doc.blob);
      var win = window.open(url, '_blank');
      if (!win) {
        var a = document.createElement('a');
        a.href = url; a.download = doc.fileName; a.click();
      }
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }).catch(function () { if (window.toast) window.toast('Could not open this document.'); });
  }

  function deleteDocument(id) {
    if (!window.confirm('Delete this document from this device?')) return;
    vaultRequest('readwrite', function (store) { return store.delete(id); })
      .then(refreshDocuments)
      .catch(function () { if (window.toast) window.toast('Could not delete this document.'); });
  }

  function localNotifications() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  }

  function enableNativeNotifications() {
    var plugin = localNotifications();
    if (!plugin) {
      $('liforaNotificationStatus').textContent = 'Native notifications become available after building and installing the updated Android APK.';
      return;
    }
    plugin.requestPermissions().then(function (result) {
      var granted = result && (result.display === 'granted' || result.receive === 'granted');
      $('liforaNotificationStatus').textContent = granted ? 'Notifications enabled. New reminders can be scheduled.' : 'Notification permission was not granted. You can enable it in Android Settings.';
    }).catch(function () {
      $('liforaNotificationStatus').textContent = 'Could not request notification permission. Check Android app settings.';
    });
  }

  function reminderNotificationId(recordId) {
    var s = String(recordId || '');
    var hash = 0;
    for (var i = 0; i < s.length; i++) hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
    return Math.abs(hash % 2000000000) + 1;
  }

  function cancelReminder(recordId) {
    var plugin = localNotifications();
    if (!plugin || !recordId) return Promise.resolve();
    return plugin.cancel({ notifications: [{ id: reminderNotificationId(recordId) }] }).catch(function () {});
  }

  function scheduleReminder(type, title, date, time, recordId) {
    var plugin = localNotifications();
    if (!plugin || type !== 'Reminder' || !date || !time) return;
    var at = new Date(date + 'T' + time + ':00');
    if (!Number.isFinite(at.getTime()) || at.getTime() <= Date.now()) return;
    plugin.schedule({ notifications: [{
      id: reminderNotificationId(recordId),
      title: 'LIFORA Reminder',
      body: title || 'You have a reminder',
      schedule: { at: at },
      smallIcon: 'ic_stat_icon_config_sample'
    }] }).then(function () {
      if ($('liforaNotificationStatus')) $('liforaNotificationStatus').textContent = 'Reminder scheduled for ' + at.toLocaleString();
    }).catch(function () {
      if ($('liforaNotificationStatus')) $('liforaNotificationStatus').textContent = 'Could not schedule this reminder. Check notification permission.';
    });
  }

  function installHooks() {
    if (window.__liforaUpgradeHooksInstalled) return;
    window.__liforaUpgradeHooksInstalled = true;
    if (typeof window.saveRecord === 'function') {
      var originalSave = window.saveRecord;
      window.saveRecord = function (event) {
        var type = $('type') && $('type').value;
        var title = $('title') && $('title').value.trim();
        var date = $('date') && $('date').value;
        var time = $('reminderTime') && $('reminderTime').value;
        var editingId = typeof window.liforaGetEditingId === 'function' ? window.liforaGetEditingId() : null;
        var startedAt = Date.now();
        var result = originalSave.apply(this, arguments);
        var saved = records().filter(function (r) {
          return r.type === type && r.title === title && Number(r.updatedAt || r.created || 0) >= startedAt;
        }).sort(function (a, b) { return Number(b.updatedAt || b.created || 0) - Number(a.updatedAt || a.created || 0); })[0];
        if (saved && title && type) {
          if (type === 'Reminder') {
            var recordId = saved.id || editingId;
            cancelReminder(recordId).then(function () { scheduleReminder(type, title, date, time, recordId); });
          }
          refreshBudget();
        }
        return result;
      };
    }
    if (typeof window.deleteRecord === 'function') {
      var originalDelete = window.deleteRecord;
      window.deleteRecord = function (id) {
        var result = originalDelete.apply(this, arguments);
        if (!records().some(function (r) { return r.id === id; })) cancelReminder(id);
        refreshBudget();
        return result;
      };
    }
  }

  function onAuthReady() {
    if (!$('appView')) return;
    var observer = new MutationObserver(function () {
      if (!$('appView').classList.contains('hidden')) {
        mount();
        installHooks();
        refreshBudget();
        refreshDocuments();
      }
    });
    observer.observe($('appView'), { attributes: true, attributeFilter: ['class'] });
    if (!$('appView').classList.contains('hidden')) {
      mount();
      installHooks();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onAuthReady);
  else onAuthReady();
  window.addEventListener('lifora:records-updated', refreshBudget);
})();