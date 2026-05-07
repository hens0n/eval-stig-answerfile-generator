(function () {
  'use strict';

  // DOM refs
  var importScreen = document.getElementById('import-screen');
  var editorScreen = document.getElementById('editor-screen');
  var btnImportCkl = document.getElementById('btn-import-ckl');
  var btnImportCklb = document.getElementById('btn-import-cklb');
  var btnImportAnswer = document.getElementById('btn-import-answer');
  var fileInputCkl = document.getElementById('file-input-ckl');
  var fileInputCklb = document.getElementById('file-input-cklb');
  var fileInputAnswer = document.getElementById('file-input-answer');
  var importError = document.getElementById('import-error');
  var btnBack = document.getElementById('btn-back');
  var stigNameEl = document.getElementById('stig-name');
  var searchInput = document.getElementById('search-input');
  var selectAllCheckbox = document.getElementById('select-all-checkbox');
  var btnSelectFiltered = document.getElementById('btn-select-filtered');
  var btnSelectNone = document.getElementById('btn-select-none');
  var itemListEl = document.getElementById('item-list');
  var detailPlaceholder = document.getElementById('detail-placeholder');
  var detailEditor = document.getElementById('detail-editor');
  var detailVulnId = document.getElementById('detail-vuln-id');
  var detailIds = document.getElementById('detail-ids');
  var detailTitle = document.getElementById('detail-title');
  var detailCheckText = document.getElementById('detail-check-text');
  var detailFixText = document.getElementById('detail-fix-text');
  var detailFindingDetails = document.getElementById('detail-finding-details');
  var detailFindingSection = document.getElementById('detail-finding-section');
  var expectedStatusButtons = document.getElementById('expected-status-buttons');
  var statusButtons = document.getElementById('status-buttons');
  var stigShortname = document.getElementById('stig-shortname');
  var detailComment = document.getElementById('detail-comment');
  var progressSummary = document.getElementById('progress-summary');
  var btnBulkStatus = document.getElementById('btn-bulk-status');
  var btnDownload = document.getElementById('btn-download');
  var bulkModal = document.getElementById('bulk-modal');
  var btnBulkCancel = document.getElementById('btn-bulk-cancel');
  var btnCopyXml = document.getElementById('btn-copy-xml');
  var btnShowXml = document.getElementById('btn-show-xml');
  var xmlModal = document.getElementById('xml-modal');
  var xmlOutput = document.getElementById('xml-output');
  var btnXmlCopy = document.getElementById('btn-xml-copy');
  var btnXmlSelect = document.getElementById('btn-xml-select');
  var btnXmlClose = document.getElementById('btn-xml-close');
  var importButtons = [btnImportCkl, btnImportCklb, btnImportAnswer];

  // --- Screen switching ---
  function showScreen(screenEl) {
    importScreen.classList.remove('active');
    editorScreen.classList.remove('active');
    screenEl.classList.add('active');
  }

  // --- Import handling ---
  btnImportCkl.addEventListener('click', function () {
    fileInputCkl.value = '';
    fileInputCkl.click();
  });
  btnImportCklb.addEventListener('click', function () {
    fileInputCklb.value = '';
    fileInputCklb.click();
  });
  btnImportAnswer.addEventListener('click', function () {
    fileInputAnswer.value = '';
    fileInputAnswer.click();
  });

  importButtons.forEach(function (button) {
    button.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        button.click();
      }
    });
  });

  function handleFileImport(inputEl, parserFn, sourceType) {
    inputEl.addEventListener('change', function () {
      var file = inputEl.files[0];
      if (!file) return;
      importError.textContent = '';
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var parsed = parserFn(e.target.result, file.name);
          parsed.sourceFile = file.name;
          parsed.sourceType = sourceType;
          App.loadData(parsed);
          enterEditor();
        } catch (err) {
          importError.textContent = 'Error: ' + err.message;
        }
      };
      reader.onerror = function () {
        importError.textContent = 'Error reading file.';
      };
      reader.readAsText(file);
    });
  }

  handleFileImport(fileInputCkl, window.parseCKL, 'ckl');
  handleFileImport(fileInputCklb, window.parseCKLB, 'cklb');
  handleFileImport(fileInputAnswer, window.parseAnswerXML, 'answer');

  // --- Enter editor ---
  function enterEditor() {
    stigNameEl.textContent = App.state.stigName || App.state.sourceFile || 'Untitled';
    stigShortname.value = App.state.stigShortName || App.state.stigName || '';
    searchInput.value = '';
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
    resetFilterControls();
    App.state.activeItemIndex = -1;
    detailEditor.hidden = true;
    detailPlaceholder.style.display = '';
    updateCounts();
    renderItemList();
    updateProgressSummary();
    showScreen(editorScreen);
  }

  // --- Back button ---
  btnBack.addEventListener('click', function () {
    importError.textContent = '';
    showScreen(importScreen);
  });

  function resetFilterControls() {
    statusPills.forEach(function (pill) {
      pill.classList.toggle('active', pill.getAttribute('data-filter-status') === 'all');
    });

    severityPills.forEach(function (pill) {
      pill.classList.remove('active');
    });
  }

  // --- Filter pills (status) ---
  var statusPills = document.querySelectorAll('[data-filter-status]');
  statusPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      statusPills.forEach(function (p) { p.classList.remove('active'); });
      pill.classList.add('active');
      App.state.filterStatus = pill.getAttribute('data-filter-status');
      renderItemList();
      updateProgressSummary();
    });
  });

  // --- Filter pills (severity) ---
  var severityPills = document.querySelectorAll('[data-filter-severity]');
  severityPills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      var sev = pill.getAttribute('data-filter-severity');
      if (pill.classList.contains('active')) {
        pill.classList.remove('active');
        App.state.filterSeverity = null;
      } else {
        severityPills.forEach(function (p) { p.classList.remove('active'); });
        pill.classList.add('active');
        App.state.filterSeverity = sev;
      }
      renderItemList();
      updateProgressSummary();
    });
  });

  // --- Search ---
  searchInput.addEventListener('input', function () {
    App.state.searchQuery = searchInput.value;
    renderItemList();
  });

  // --- Render item list ---
  function renderItemList() {
    itemListEl.textContent = '';
    var filtered = App.getFilteredItems();

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'item-list-empty';
      empty.textContent = App.state.items.length === 0 ? 'Import a file to begin.' : 'No vulnerabilities match the current filters.';
      itemListEl.appendChild(empty);
      syncSelectionControls();
      return;
    }

    for (var i = 0; i < filtered.length; i++) {
      var item = filtered[i];
      var row = document.createElement('div');
      row.className = 'item-row';
      if (item.index === App.state.activeItemIndex) {
        row.classList.add('active');
      }
      if (!item.selected) {
        row.classList.add('dimmed');
      }
      row.setAttribute('data-index', item.index);

      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'item-checkbox';
      checkbox.checked = item.selected;
      (function (itm, cb, r) {
        cb.addEventListener('change', function (e) {
          e.stopPropagation();
          itm.selected = cb.checked;
          r.classList.toggle('dimmed', !itm.selected);
          updateProgressSummary();
        });
      })(item, checkbox, row);

      var content = document.createElement('div');
      content.className = 'item-content';

      var top = document.createElement('div');
      top.className = 'item-top';

      var vulnSpan = document.createElement('span');
      vulnSpan.className = 'item-vuln-id';
      vulnSpan.textContent = item.vulnId;

      var badge = document.createElement('span');
      badge.className = 'item-badge ' + App.statusBadgeClass(item.status);
      badge.textContent = App.statusLabel(item.status);

      top.appendChild(vulnSpan);
      top.appendChild(badge);

      var meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = item.stigId + ' | ' + App.severityLabel(item.severity);

      var titleDiv = document.createElement('div');
      titleDiv.className = 'item-title';
      titleDiv.textContent = item.title;

      content.appendChild(top);
      content.appendChild(meta);
      content.appendChild(titleDiv);

      row.appendChild(checkbox);
      row.appendChild(content);

      (function (itm) {
        row.addEventListener('click', function (e) {
          if (e.target.tagName === 'INPUT') return;
          selectItem(itm.index);
        });
      })(item);

      itemListEl.appendChild(row);
    }

    syncSelectionControls();
  }

  function syncSelectionControls() {
    var summary = App.getFilteredSelectionSummary();
    selectAllCheckbox.checked = summary.allSelected;
    selectAllCheckbox.indeterminate = summary.partiallySelected;
    selectAllCheckbox.disabled = summary.total === 0;
  }

  // --- Selection controls ---
  selectAllCheckbox.addEventListener('change', function () {
    var checked = selectAllCheckbox.checked;
    var filtered = App.getFilteredItems();
    for (var i = 0; i < filtered.length; i++) {
      filtered[i].selected = checked;
    }
    renderItemList();
    updateProgressSummary();
  });

  btnSelectFiltered.addEventListener('click', function () {
    var filtered = App.getFilteredItems();
    for (var i = 0; i < filtered.length; i++) {
      filtered[i].selected = true;
    }
    renderItemList();
    updateProgressSummary();
  });

  btnSelectNone.addEventListener('click', function () {
    for (var i = 0; i < App.state.items.length; i++) {
      App.state.items[i].selected = false;
    }
    selectAllCheckbox.checked = false;
    renderItemList();
    updateProgressSummary();
  });

  // --- Select item ---
  function selectItem(index) {
    saveCurrentItem();
    App.state.activeItemIndex = index;
    var item = App.state.items[index];
    if (!item) return;

    detailPlaceholder.style.display = 'none';
    detailEditor.hidden = false;

    detailVulnId.textContent = item.vulnId;
    detailIds.textContent = 'Rule: ' + item.ruleId + ' | STIG: ' + item.stigId;
    detailTitle.textContent = item.title;
    detailCheckText.textContent = item.checkText;
    detailFixText.textContent = item.fixText;
    detailFindingDetails.textContent = item.findingDetails || '(none)';
    detailFindingSection.hidden = !item.findingDetails;
    detailComment.value = item.comment;

    // Update expected status button active states
    var eBtns = expectedStatusButtons.querySelectorAll('[data-expected-status]');
    for (var i = 0; i < eBtns.length; i++) {
      eBtns[i].classList.toggle('active', eBtns[i].getAttribute('data-expected-status') === item.expectedStatus);
    }

    // Update override status button active states
    var btns = statusButtons.querySelectorAll('[data-status]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-status') === item.status);
    }

    // Highlight row in list
    var rows = itemListEl.querySelectorAll('.item-row');
    for (var j = 0; j < rows.length; j++) {
      rows[j].classList.toggle('active', parseInt(rows[j].getAttribute('data-index'), 10) === index);
    }
  }

  // --- Save current item ---
  function saveCurrentItem() {
    if (App.state.activeItemIndex < 0) return;
    var item = App.state.items[App.state.activeItemIndex];
    if (!item) return;
    var before = item.selected;
    item.comment = detailComment.value;
    autoSelectIfModified(item);
    if (item.selected !== before) {
      renderItemList();
      updateProgressSummary();
    }
  }

  // Auto-select items whose editable fields diverge from the loaded checklist values.
  function autoSelectIfModified(item) {
    if (item.status !== item.originalStatus
        || item.expectedStatus !== item.originalExpectedStatus
        || item.comment !== item.originalComment) {
      item.selected = true;
    }
  }

  // --- Expected status buttons ---
  expectedStatusButtons.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-expected-status]');
    if (!btn) return;
    var newStatus = btn.getAttribute('data-expected-status');
    if (App.state.activeItemIndex < 0) return;
    var item = App.state.items[App.state.activeItemIndex];
    item.expectedStatus = newStatus;
    autoSelectIfModified(item);

    var btns = expectedStatusButtons.querySelectorAll('[data-expected-status]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-expected-status') === newStatus);
    }

    renderItemList();
    updateProgressSummary();
    var rows = itemListEl.querySelectorAll('.item-row');
    for (var j = 0; j < rows.length; j++) {
      rows[j].classList.toggle('active', parseInt(rows[j].getAttribute('data-index'), 10) === App.state.activeItemIndex);
    }
  });

  // --- Status buttons ---
  statusButtons.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-status]');
    if (!btn) return;
    var newStatus = btn.getAttribute('data-status');
    if (App.state.activeItemIndex < 0) return;
    var item = App.state.items[App.state.activeItemIndex];
    item.status = newStatus;
    autoSelectIfModified(item);

    var btns = statusButtons.querySelectorAll('[data-status]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-status') === newStatus);
    }

    updateCounts();
    renderItemList();
    updateProgressSummary();
    // Re-highlight active row
    var rows = itemListEl.querySelectorAll('.item-row');
    for (var j = 0; j < rows.length; j++) {
      rows[j].classList.toggle('active', parseInt(rows[j].getAttribute('data-index'), 10) === App.state.activeItemIndex);
    }
  });

  // --- Update counts ---
  function updateCounts() {
    var counts = App.getStatusCounts();
    document.getElementById('count-all').textContent = counts.all;
    document.getElementById('count-open').textContent = counts.Open;
    document.getElementById('count-naf').textContent = counts.NotAFinding;
    document.getElementById('count-na').textContent = counts.Not_Applicable;
    document.getElementById('count-nr').textContent = counts.Not_Reviewed;
  }

  // --- Update progress summary ---
  function updateProgressSummary() {
    progressSummary.textContent = '';
    var sel = App.getSelectedCount();
    var totalItems = App.state.items.length;

    var prefix = document.createElement('span');
    prefix.textContent = sel.total + ' of ' + totalItems + ' selected | ';
    progressSummary.appendChild(prefix);

    var entries = [
      { label: 'NaF', count: sel.byStatus.NotAFinding, cls: 'color-naf' },
      { label: 'Open', count: sel.byStatus.Open, cls: 'color-open' },
      { label: 'N/A', count: sel.byStatus.Not_Applicable, cls: 'color-na' },
      { label: 'NR', count: sel.byStatus.Not_Reviewed, cls: 'color-nr' }
    ];

    var colorMap = {
      'color-naf': 'var(--color-naf)',
      'color-open': 'var(--color-open)',
      'color-na': 'var(--color-na)',
      'color-nr': 'var(--color-nr)'
    };

    for (var i = 0; i < entries.length; i++) {
      var span = document.createElement('span');
      span.style.color = colorMap[entries[i].cls];
      span.textContent = entries[i].count + ' ' + entries[i].label;
      progressSummary.appendChild(span);
      if (i < entries.length - 1) {
        var sep = document.createElement('span');
        sep.textContent = ' | ';
        progressSummary.appendChild(sep);
      }
    }

    btnDownload.textContent = 'Download Answer File (' + sel.total + ' items)';
  }

  // --- Bulk status modal ---
  btnBulkStatus.addEventListener('click', function () {
    var filtered = App.getFilteredItems();
    var hasSelectedInView = filtered.some(function (item) {
      return item.selected;
    });

    if (!hasSelectedInView) {
      alert('Select at least one visible item before applying a bulk status.');
      return;
    }
    bulkModal.hidden = false;
  });

  btnBulkCancel.addEventListener('click', function () {
    bulkModal.hidden = true;
  });

  bulkModal.querySelector('.modal-overlay').addEventListener('click', function () {
    bulkModal.hidden = true;
  });

  var bulkButtons = bulkModal.querySelectorAll('[data-bulk-status]');
  bulkButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var newStatus = btn.getAttribute('data-bulk-status');
      var filtered = App.getFilteredItems();
      for (var i = 0; i < filtered.length; i++) {
        if (filtered[i].selected) {
          filtered[i].status = newStatus;
        }
      }
      bulkModal.hidden = true;
      updateCounts();
      renderItemList();
      updateProgressSummary();
      // Update detail if active
      if (App.state.activeItemIndex >= 0) {
        var item = App.state.items[App.state.activeItemIndex];
        var btns = statusButtons.querySelectorAll('[data-status]');
        for (var j = 0; j < btns.length; j++) {
          btns[j].classList.toggle('active', btns[j].getAttribute('data-status') === item.status);
        }
      }
    });
  });

  // --- Download ---
  btnDownload.addEventListener('click', function () {
    saveCurrentItem();
    window.exportAnswerXML();
  });

  // --- Copy to Clipboard ---
  btnCopyXml.addEventListener('click', function () {
    saveCurrentItem();
    var xml = window.generateAnswerXML();
    if (!xml) {
      alert('No items selected for export.');
      return;
    }
    copyToClipboard(xml, btnCopyXml);
  });

  // --- Show XML Modal ---
  btnShowXml.addEventListener('click', function () {
    saveCurrentItem();
    var xml = window.generateAnswerXML();
    if (!xml) {
      alert('No items selected for export.');
      return;
    }
    xmlOutput.value = xml;
    var baseName = (App.state.sourceFile || 'export').replace(/\.[^.]+$/, '');
    document.getElementById('xml-filename').textContent = baseName + '_AnswerFile.xml';
    xmlModal.hidden = false;
  });

  btnXmlClose.addEventListener('click', function () {
    xmlModal.hidden = true;
  });

  xmlModal.querySelector('.modal-overlay').addEventListener('click', function () {
    xmlModal.hidden = true;
  });

  btnXmlSelect.addEventListener('click', function () {
    xmlOutput.select();
  });

  btnXmlCopy.addEventListener('click', function () {
    var xml = xmlOutput.value;
    copyToClipboard(xml, btnXmlCopy);
  });

  function copyToClipboard(text, feedbackBtn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showCopyFeedback(feedbackBtn, true);
      }, function () {
        fallbackCopy(text, feedbackBtn);
      });
    } else {
      fallbackCopy(text, feedbackBtn);
    }
  }

  function fallbackCopy(text, feedbackBtn) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      var ok = document.execCommand('copy');
      showCopyFeedback(feedbackBtn, ok);
    } catch (e) {
      showCopyFeedback(feedbackBtn, false);
    }
    document.body.removeChild(ta);
  }

  function showCopyFeedback(btn, success) {
    var original = btn.textContent;
    btn.textContent = success ? 'Copied!' : 'Copy failed - use Select All';
    setTimeout(function () { btn.textContent = original; }, 2000);
  }

  // --- ShortName blur: save to state ---
  stigShortname.addEventListener('input', function () {
    App.state.stigShortName = stigShortname.value.trim();
  });

  // --- Field blur: save current item ---
  detailComment.addEventListener('blur', saveCurrentItem);

  // --- Keyboard navigation ---
  document.addEventListener('keydown', function (e) {
    if (!editorScreen.classList.contains('active')) return;
    var tag = document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    var filtered = App.getFilteredItems();
    if (filtered.length === 0) return;

    var currentFiltered = -1;
    for (var i = 0; i < filtered.length; i++) {
      if (filtered[i].index === App.state.activeItemIndex) {
        currentFiltered = i;
        break;
      }
    }

    var handled = false;
    if (e.key === 'ArrowDown' || e.key === 'j') {
      var next = currentFiltered + 1;
      if (next < filtered.length) {
        selectItem(filtered[next].index);
        handled = true;
      }
    } else if (e.key === 'ArrowUp' || e.key === 'k') {
      var prev = currentFiltered - 1;
      if (prev >= 0) {
        selectItem(filtered[prev].index);
        handled = true;
      } else if (currentFiltered === -1 && filtered.length > 0) {
        selectItem(filtered[0].index);
        handled = true;
      }
    } else if (e.key === ' ') {
      if (App.state.activeItemIndex >= 0) {
        var item = App.state.items[App.state.activeItemIndex];
        item.selected = !item.selected;
        renderItemList();
        updateProgressSummary();
        handled = true;
      }
    } else if (e.key === '/') {
      searchInput.focus();
      searchInput.select();
      handled = true;
    } else if (e.key === 'Escape') {
      if (!bulkModal.hidden) {
        bulkModal.hidden = true;
        handled = true;
      } else if (!xmlModal.hidden) {
        xmlModal.hidden = true;
        handled = true;
      }
    }

    if (handled) {
      e.preventDefault();
      // Scroll active row into view
      var activeRow = itemListEl.querySelector('.item-row.active');
      if (activeRow) {
        activeRow.scrollIntoView({ block: 'nearest' });
      }
    }
  });

})();
