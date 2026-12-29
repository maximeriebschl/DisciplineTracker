(function (root) {
  'use strict';

  var D = root.DT;
  var $ = D.ui.dom.$;

  var UPDATE_MSGS = {
    checking: 'Checking GitHub…',
    latest: 'You are on the latest version.',
    'update-found': 'New version found — downloading…',
    error: 'Could not reach GitHub. Try again later.'
  };

  var pendingImport = null;

  window.__onUpdateStatus = function (status) {
    var el = $('update-status');
    if (el) el.textContent = UPDATE_MSGS[status] || '';
  };

  function setDataStatus(msg) {
    var el = $('data-status');
    if (el) el.textContent = msg || '';
  }

  function hideConfirm() {
    pendingImport = null;
    var box = $('import-confirm');
    if (box) box.classList.add('hidden');
    var txt = $('import-confirm-text');
    if (txt) txt.textContent = '';
  }

  window.__onExportResult = function (ok, message) {
    if (ok) setDataStatus(message || 'Backup saved.');
    else if (message === 'cancelled') setDataStatus('Export cancelled.');
    else setDataStatus('Export failed: ' + (message || 'unknown error'));
  };

  function exportData() {
    var json;
    try {
      var app = D.app;
      json = JSON.stringify(D.logic.buildExportData(app.tasks, app.done, app.time, Date.now()), null, 2);
    } catch (e) {
      setDataStatus('Export failed: could not prepare data.');
      return;
    }
    if (window.AndroidBridge && window.AndroidBridge.exportData) {
      setDataStatus('Choose where to save the backup…');
      try {
        window.AndroidBridge.exportData(json);
      } catch (e) {
        setDataStatus('Export failed: could not open the file picker.');
      }
      return;
    }
    try {
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'disciplinetracker-backup-' + D.today() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      setDataStatus('Backup download started.');
    } catch (e) {
      setDataStatus('Export failed in this browser.');
    }
  }

  function handleImportText(text) {
    hideConfirm();
    var res = D.logic.parseImportText(text);
    if (!res.ok) {
      setDataStatus('Import failed: ' + res.error + '. Nothing was changed.');
      return;
    }
    pendingImport = res.data;
    var doneCount = Object.keys(res.data.done).length;
    $('import-confirm-text').textContent = 'Replace current data with this backup? ' +
      res.data.tasks.length + ' tasks, ' + doneCount + ' done entries, ' + res.data.time.length +
      ' time entries. This cannot be undone.';
    $('import-confirm').classList.remove('hidden');
    setDataStatus('');
  }

  window.__onImportData = function (text, error) {
    if (error) {
      if (error === 'cancelled') setDataStatus('Import cancelled.');
      else setDataStatus('Import failed: ' + error + '. Nothing was changed.');
      return;
    }
    handleImportText(text);
  };

  function importData() {
    hideConfirm();
    setDataStatus('');
    if (window.AndroidBridge && window.AndroidBridge.importData) {
      setDataStatus('Choose a backup file…');
      try {
        window.AndroidBridge.importData();
      } catch (e) {
        setDataStatus('Import failed: could not open the file picker.');
      }
      return;
    }
    var input = $('import-file');
    input.value = '';
    input.click();
  }

  function onFileChosen() {
    var input = $('import-file');
    var file = input.files && input.files[0];
    if (!file) return;
    if (file.size > D.logic.MAX_IMPORT_CHARS) {
      setDataStatus('Import failed: file is too large. Nothing was changed.');
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () {
      setDataStatus('Import failed: could not read the file. Nothing was changed.');
    };
    reader.onload = function () {
      handleImportText(String(reader.result || ''));
    };
    reader.readAsText(file);
  }

  function confirmImport() {
    if (!pendingImport) return;
    var app = D.app;
    var prev = { tasks: app.tasks, done: app.done, time: app.time, readOnly: app.readOnly, error: app.error };
    app.tasks = pendingImport.tasks;
    app.done = pendingImport.done;
    app.time = pendingImport.time;
    app.readOnly = false;
    app.error = null;
    if (!D.storage.save(app)) {
      app.tasks = prev.tasks;
      app.done = prev.done;
      app.time = prev.time;
      app.readOnly = prev.readOnly;
      app.error = prev.error;
      hideConfirm();
      setDataStatus('Import failed: could not save data. Nothing was changed.');
      return;
    }
    var count = pendingImport.tasks.length;
    hideConfirm();
    var banner = $('data-error');
    if (banner) {
      banner.classList.add('hidden');
      banner.textContent = '';
    }
    setDataStatus('Import complete: ' + count + ' tasks restored.');
  }

  function render() {
    var v = 'web preview';
    try {
      if (window.AndroidBridge && window.AndroidBridge.getVersion) v = window.AndroidBridge.getVersion();
    } catch (e) {}
    $('set-version').textContent = v;
    $('update-status').textContent = '';
    hideConfirm();
    setDataStatus('');
    $('import-file').value = '';
    D.nav.show('settings');
  }

  function checkUpdates() {
    var el = $('update-status');
    if (window.AndroidBridge && window.AndroidBridge.checkForUpdate) {
      el.textContent = UPDATE_MSGS.checking;
      window.AndroidBridge.checkForUpdate();
    } else {
      el.textContent = 'Update checks only work inside the installed app.';
    }
  }

  function init() {
    $('check-updates').addEventListener('click', checkUpdates);
    $('export-data').addEventListener('click', exportData);
    $('import-data').addEventListener('click', importData);
    $('import-file').addEventListener('change', onFileChosen);
    $('import-confirm-btn').addEventListener('click', confirmImport);
    $('import-cancel').addEventListener('click', function () {
      hideConfirm();
      setDataStatus('Import cancelled.');
    });
  }

  D.ui.settings = { render: render, init: init };
})(window);
