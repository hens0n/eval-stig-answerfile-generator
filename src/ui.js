(function () {
  'use strict';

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
  var stigShortname = document.getElementById('stig-shortname');
  var metaSource = document.getElementById('meta-source');
  var metaRelease = document.getElementById('meta-release');
  var metaVisible = document.getElementById('meta-visible');
  var searchInput = document.getElementById('search-input');
  var btnClearSearch = document.getElementById('btn-clear-search');
  var searchSummary = document.getElementById('search-summary');
  var selectAllCheckbox = document.getElementById('select-all-checkbox');
  var btnSelectFiltered = document.getElementById('btn-select-filtered');
  var btnSelectNone = document.getElementById('btn-select-none');
  var selectionSummary = document.getElementById('selection-summary');
  var itemListEl = document.getElementById('item-list');
  var detailPlaceholder = document.getElementById('detail-placeholder');
  var detailPlaceholderTitle = document.getElementById('detail-placeholder-title');
  var detailPlaceholderHint = document.getElementById('detail-placeholder-hint');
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
  var detailComment = document.getElementById('detail-comment');
  var editorNotice = document.getElementById('editor-notice');
  var progressSummary = document.getElementById('progress-summary');
  var btnBulkStatus = document.getElementById('btn-bulk-status');
  var btnCopyXml = document.getElementById('btn-copy-xml');
  var btnShowXml = document.getElementById('btn-show-xml');
  var btnDownload = document.getElementById('btn-download');
  var bulkModal = document.getElementById('bulk-modal');
  var btnBulkCancel = document.getElementById('btn-bulk-cancel');
  var xmlModal = document.getElementById('xml-modal');
  var xmlOutput = document.getElementById('xml-output');
  var btnXmlCopy = document.getElementById('btn-xml-copy');
  var btnXmlSelect = document.getElementById('btn-xml-select');
  var btnXmlClose = document.getElementById('btn-xml-close');
  var importButtons = [btnImportCkl, btnImportCklb, btnImportAnswer];
  var statusPills = document.querySelectorAll('[data-filter-status]');
  var severityPills = document.querySelectorAll('[data-filter-severity]');
  var bulkButtons = bulkModal.querySelectorAll('[data-bulk-status]');
  var noticeTimer = null;

  function showScreen(screenEl) {
    importScreen.classList.remove('active');
    editorScreen.classList.remove('active');
    screenEl.classList.add('active');
  }

  function getActiveItem() {
    if (App.state.activeItemIndex < 0) {
      return null;
    }
    return App.state.items[App.state.activeItemIndex] || null;
  }

  function countSelected(items) {
    var total = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].selected) {
        total++;
      }
    }
    return total;
  }

  function formatSourceTypeLabel(sourceType) {
    if (sourceType === 'ckl') return 'CKL import';
    if (sourceType === 'cklb') return 'CKLB import';
    if (sourceType === 'answer' || sourceType === 'answer-xml') return 'Answer XML';
    return 'Source';
  }

  function showEditorNotice(message, tone) {
    if (!message) {
      return;
    }

    if (noticeTimer) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }

    editorNotice.hidden = false;
    editorNotice.className = 'editor-notice is-' + (tone || 'success');
    editorNotice.textContent = message;

    noticeTimer = setTimeout(function () {
      editorNotice.hidden = true;
      editorNotice.textContent = '';
      editorNotice.className = 'editor-notice';
    }, 3200);
  }

  function clearEditorNotice() {
    if (noticeTimer) {
      clearTimeout(noticeTimer);
      noticeTimer = null;
    }
    editorNotice.hidden = true;
    editorNotice.textContent = '';
    editorNotice.className = 'editor-notice';
  }

  function setDetailPlaceholder(title, hint) {
    detailPlaceholderTitle.textContent = title;
    detailPlaceholderHint.textContent = hint || '';
    detailPlaceholder.hidden = false;
    detailEditor.hidden = true;
  }

  function renderDetail() {
    var item = getActiveItem();

    if (!item) {
      if (!App.state.items.length) {
        setDetailPlaceholder('No vulnerabilities loaded yet.', 'Import a checklist or answer file to begin.');
      } else if (!App.getFilteredItems().length) {
        setDetailPlaceholder('No vulnerabilities match the current filters.', 'Clear search or adjust the filters to bring items back into view.');
      } else {
        setDetailPlaceholder('Select a vulnerability to view details.', 'Use arrow keys or j/k to move through the list.');
      }
      return;
    }

    detailPlaceholder.hidden = true;
    detailEditor.hidden = false;
    detailVulnId.textContent = item.vulnId || 'Unknown ID';
    detailIds.textContent = 'Rule: ' + (item.ruleId || 'n/a') + ' | STIG: ' + (item.stigId || 'n/a');
    detailTitle.textContent = item.title || item.vulnId || 'Untitled finding';
    detailCheckText.textContent = item.checkText || 'No check text provided in the source file.';
    detailFixText.textContent = item.fixText || 'No fix text provided in the source file.';
    if (detailFindingDetails && detailFindingSection) {
      detailFindingDetails.textContent = item.findingDetails || '(none)';
      detailFindingSection.hidden = !item.findingDetails;
    }
    detailComment.value = item.comment || '';

    var expectedButtons = expectedStatusButtons.querySelectorAll('[data-expected-status]');
    for (var i = 0; i < expectedButtons.length; i++) {
      expectedButtons[i].classList.toggle('active', expectedButtons[i].getAttribute('data-expected-status') === item.expectedStatus);
    }

    var overrideButtons = statusButtons.querySelectorAll('[data-status]');
    for (var j = 0; j < overrideButtons.length; j++) {
      overrideButtons[j].classList.toggle('active', overrideButtons[j].getAttribute('data-status') === item.status);
    }
  }

  function syncActiveItemToFiltered() {
    var filtered = App.getFilteredItems();
    if (!filtered.length) {
      App.state.activeItemIndex = -1;
      return;
    }

    for (var i = 0; i < filtered.length; i++) {
      if (filtered[i].index === App.state.activeItemIndex) {
        return;
      }
    }

    App.state.activeItemIndex = filtered[0].index;
  }

  function updateShortNameState() {
    stigShortname.classList.toggle('is-empty', !stigShortname.value.trim());
  }

  function updateCounts() {
    var counts = App.getStatusCounts();
    document.getElementById('count-all').textContent = counts.all;
    document.getElementById('count-open').textContent = counts.Open;
    document.getElementById('count-naf').textContent = counts.NotAFinding;
    document.getElementById('count-na').textContent = counts.Not_Applicable;
    document.getElementById('count-nr').textContent = counts.Not_Reviewed;
  }

  function updateToolbarMeta() {
    var filtered = App.getFilteredItems();
    var sourceLabel = formatSourceTypeLabel(App.state.sourceType);
    var sourceName = App.state.sourceFile || 'In-memory session';

    metaSource.textContent = sourceLabel + ': ' + sourceName;
    metaVisible.textContent = 'Visible: ' + filtered.length + ' of ' + App.state.items.length;

    if (App.state.releaseInfo) {
      metaRelease.hidden = false;
      metaRelease.textContent = 'Release: ' + App.state.releaseInfo;
    } else {
      metaRelease.hidden = true;
      metaRelease.textContent = '';
    }
  }

  function updateSearchSummary() {
    var filtered = App.getFilteredItems();
    var query = App.state.searchQuery.trim();
    var filterCount = (App.state.filterStatus !== 'all' ? 1 : 0) + (App.state.filterSeverity ? 1 : 0);

    btnClearSearch.hidden = !query;
    btnClearSearch.disabled = !query;

    if (query) {
      searchSummary.textContent = filtered.length + ' matches for "' + query + '"';
      return;
    }

    if (filterCount > 0) {
      searchSummary.textContent = filtered.length + ' visible after filters. Press / to focus search.';
      return;
    }

    searchSummary.textContent = App.state.items.length + ' total vulnerabilities. Press / to focus search.';
  }

  function updateSelectionSummary() {
    var filtered = App.getFilteredItems();
    var visibleSelected = countSelected(filtered);

    if (!filtered.length) {
      selectionSummary.textContent = 'No visible items';
      return;
    }

    selectionSummary.textContent = visibleSelected + ' of ' + filtered.length + ' visible selected';
  }

  function updateProgressSummary() {
    progressSummary.textContent = '';
    var selected = App.getSelectedCount();
    var totalItems = App.state.items.length;

    var prefix = document.createElement('span');
    prefix.textContent = selected.total + ' of ' + totalItems + ' selected | ';
    progressSummary.appendChild(prefix);

    var entries = [
      { label: 'NaF', count: selected.byStatus.NotAFinding, color: 'var(--color-naf)' },
      { label: 'Open', count: selected.byStatus.Open, color: 'var(--color-open)' },
      { label: 'N/A', count: selected.byStatus.Not_Applicable, color: 'var(--color-na)' },
      { label: 'NR', count: selected.byStatus.Not_Reviewed, color: 'var(--color-nr)' }
    ];

    for (var i = 0; i < entries.length; i++) {
      var span = document.createElement('span');
      span.style.color = entries[i].color;
      span.textContent = entries[i].count + ' ' + entries[i].label;
      progressSummary.appendChild(span);
      if (i < entries.length - 1) {
        var separator = document.createElement('span');
        separator.textContent = ' | ';
        progressSummary.appendChild(separator);
      }
    }
  }

  function updateActionStates() {
    var selected = App.getSelectedCount();
    var filtered = App.getFilteredItems();
    var visibleSelected = countSelected(filtered);

    btnBulkStatus.disabled = visibleSelected === 0;
    btnBulkStatus.textContent = visibleSelected > 0 ? 'Bulk Status (' + visibleSelected + ')' : 'Bulk Status';

    btnCopyXml.disabled = selected.total === 0;
    btnShowXml.disabled = selected.total === 0;
    btnDownload.disabled = selected.total === 0;
    btnDownload.textContent = selected.total > 0 ? 'Download Answer File (' + selected.total + ' items)' : 'Download Answer File';

    btnSelectFiltered.disabled = filtered.length === 0;
    btnSelectNone.disabled = App.state.items.length === 0 || selected.total === 0;
  }

  function syncSelectionControls() {
    var summary = App.getFilteredSelectionSummary();
    selectAllCheckbox.checked = summary.allSelected;
    selectAllCheckbox.indeterminate = summary.partiallySelected;
    selectAllCheckbox.disabled = summary.total === 0;
  }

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
      row.setAttribute('data-index', item.index);
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');
      row.setAttribute('aria-selected', item.index === App.state.activeItemIndex ? 'true' : 'false');

      if (item.index === App.state.activeItemIndex) {
        row.classList.add('active');
      }
      if (!item.selected) {
        row.classList.add('dimmed');
      }

      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'item-checkbox';
      checkbox.checked = item.selected;
      checkbox.setAttribute('aria-label', 'Select ' + (item.vulnId || item.title || 'item'));

      (function (itm) {
        checkbox.addEventListener('change', function (e) {
          e.stopPropagation();
          itm.selected = checkbox.checked;
          refreshEditor();
        });
      })(item);

      var content = document.createElement('div');
      content.className = 'item-content';

      var top = document.createElement('div');
      top.className = 'item-top';

      var vulnSpan = document.createElement('span');
      vulnSpan.className = 'item-vuln-id';
      vulnSpan.textContent = item.vulnId || 'Unknown ID';

      var badge = document.createElement('span');
      badge.className = 'item-badge ' + App.statusBadgeClass(item.status);
      badge.textContent = App.statusLabel(item.status);

      top.appendChild(vulnSpan);
      top.appendChild(badge);

      var meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = (item.stigId || item.ruleId || 'No identifier') + ' | ' + App.severityLabel(item.severity);

      var title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = item.title || item.vulnId || 'Untitled finding';

      content.appendChild(top);
      content.appendChild(meta);
      content.appendChild(title);

      row.appendChild(checkbox);
      row.appendChild(content);

      (function (index) {
        row.addEventListener('click', function (e) {
          if (e.target.tagName === 'INPUT') {
            return;
          }
          selectItem(index);
        });

        row.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            selectItem(index);
          }
        });
      })(item.index);

      itemListEl.appendChild(row);
    }

    syncSelectionControls();
  }

  function refreshEditor() {
    syncActiveItemToFiltered();
    updateCounts();
    renderItemList();
    renderDetail();
    updateToolbarMeta();
    updateSearchSummary();
    updateSelectionSummary();
    updateProgressSummary();
    updateActionStates();
    updateShortNameState();
  }

  function saveCurrentItem() {
    var item = getActiveItem();
    if (!item) {
      return;
    }
    var before = item.selected;
    item.comment = detailComment.value;
    autoSelectIfModified(item);
    if (item.selected !== before) {
      refreshEditor();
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

  function selectItem(index) {
    saveCurrentItem();
    App.state.activeItemIndex = index;
    renderItemList();
    renderDetail();
  }

  function openBulkModal() {
    if (btnBulkStatus.disabled) {
      showEditorNotice('Select at least one visible item before applying a bulk status.', 'warning');
      return;
    }
    bulkModal.hidden = false;
  }

  function closeBulkModal() {
    bulkModal.hidden = true;
  }

  function closeXmlModal() {
    xmlModal.hidden = true;
  }

  function getExportFileName() {
    var baseName = (App.state.sourceFile || 'export').replace(/\.[^.]+$/, '');
    return baseName + '_AnswerFile.xml';
  }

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
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();

    try {
      showCopyFeedback(feedbackBtn, document.execCommand('copy'));
    } catch (e) {
      showCopyFeedback(feedbackBtn, false);
    }

    document.body.removeChild(textarea);
  }

  function showCopyFeedback(button, success) {
    var original = button.textContent;
    button.textContent = success ? 'Copied!' : 'Copy failed';
    setTimeout(function () {
      button.textContent = original;
    }, 1800);

    if (success) {
      showEditorNotice('XML copied to the clipboard.', 'success');
    } else {
      showEditorNotice('Clipboard copy failed. Use Show XML and Select All instead.', 'warning');
    }
  }

  function resetFilterControls() {
    for (var i = 0; i < statusPills.length; i++) {
      statusPills[i].classList.toggle('active', statusPills[i].getAttribute('data-filter-status') === 'all');
    }

    for (var j = 0; j < severityPills.length; j++) {
      severityPills[j].classList.remove('active');
    }
  }

  function enterEditor(message) {
    stigNameEl.textContent = App.state.stigName || App.state.sourceFile || 'Untitled';
    stigShortname.value = App.state.stigShortName || App.state.stigName || '';
    App.state.activeItemIndex = -1;
    searchInput.value = '';
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
    resetFilterControls();
    clearEditorNotice();
    showScreen(editorScreen);
    refreshEditor();

    if (message) {
      showEditorNotice(message, 'success');
    }
  }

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

  for (var i = 0; i < importButtons.length; i++) {
    (function (button) {
      button.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          button.click();
        }
      });
    })(importButtons[i]);
  }

  function importFile(file, parserFn, sourceType) {
    if (!file) {
      return;
    }

    importError.textContent = '';
    var reader = new FileReader();

    reader.onload = function (e) {
      try {
        var parsed = parserFn(e.target.result, file.name);
        parsed.sourceFile = file.name;
        parsed.sourceType = sourceType;
        App.loadData(parsed);
        enterEditor('Loaded ' + App.state.items.length + ' vulnerabilities from ' + file.name + '.');
      } catch (err) {
        importError.textContent = 'Error: ' + err.message;
      }
    };

    reader.onerror = function () {
      importError.textContent = 'Error reading file.';
    };

    reader.readAsText(file);
  }

  function handleFileImport(inputEl, parserFn, sourceType) {
    inputEl.addEventListener('change', function () {
      importFile(inputEl.files[0], parserFn, sourceType);
    });
  }

  function resolveImportConfig(fileName) {
    var lower = (fileName || '').toLowerCase();
    if (lower.endsWith('.ckl')) {
      return { parser: window.parseCKL, sourceType: 'ckl' };
    }
    if (lower.endsWith('.cklb')) {
      return { parser: window.parseCKLB, sourceType: 'cklb' };
    }
    if (lower.endsWith('.xml')) {
      return { parser: window.parseAnswerXML, sourceType: 'answer' };
    }
    return null;
  }

  function handleDroppedFile(file) {
    if (!file) {
      return;
    }

    var config = resolveImportConfig(file.name);
    if (!config) {
      importError.textContent = 'Error: Unsupported file type "' + file.name + '". Please drop a .ckl, .cklb, or .xml file.';
      return;
    }

    importFile(file, config.parser, config.sourceType);
  }

  function isFileDrag(e) {
    var dt = e.dataTransfer;
    if (!dt || !dt.types) {
      return false;
    }
    for (var idx = 0; idx < dt.types.length; idx++) {
      if (dt.types[idx] === 'Files') {
        return true;
      }
    }
    return false;
  }

  function clearDragHighlights() {
    importScreen.classList.remove('is-drag-over');
    for (var idx = 0; idx < importButtons.length; idx++) {
      importButtons[idx].classList.remove('is-drag-over');
    }
  }

  var screenDragDepth = 0;

  window.addEventListener('dragover', function (e) {
    if (importScreen.classList.contains('active') && isFileDrag(e)) {
      e.preventDefault();
    }
  });

  window.addEventListener('drop', function (e) {
    if (importScreen.classList.contains('active') && isFileDrag(e)) {
      e.preventDefault();
    }
  });

  importScreen.addEventListener('dragenter', function (e) {
    if (!isFileDrag(e)) {
      return;
    }
    e.preventDefault();
    screenDragDepth++;
    importScreen.classList.add('is-drag-over');
  });

  importScreen.addEventListener('dragover', function (e) {
    if (!isFileDrag(e)) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    importScreen.classList.add('is-drag-over');
  });

  importScreen.addEventListener('dragleave', function (e) {
    if (!isFileDrag(e)) {
      return;
    }
    screenDragDepth = Math.max(0, screenDragDepth - 1);
    if (screenDragDepth === 0) {
      clearDragHighlights();
    }
  });

  importScreen.addEventListener('drop', function (e) {
    if (!isFileDrag(e)) {
      return;
    }
    e.preventDefault();
    screenDragDepth = 0;
    clearDragHighlights();

    var files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length > 0) {
      handleDroppedFile(files[0]);
    }
  });

  for (var cardIdx = 0; cardIdx < importButtons.length; cardIdx++) {
    (function (card) {
      var cardDragDepth = 0;

      card.addEventListener('dragenter', function (e) {
        if (!isFileDrag(e)) {
          return;
        }
        e.preventDefault();
        cardDragDepth++;
        card.classList.add('is-drag-over');
      });

      card.addEventListener('dragleave', function (e) {
        if (!isFileDrag(e)) {
          return;
        }
        cardDragDepth = Math.max(0, cardDragDepth - 1);
        if (cardDragDepth === 0) {
          card.classList.remove('is-drag-over');
        }
      });

      card.addEventListener('drop', function () {
        cardDragDepth = 0;
        card.classList.remove('is-drag-over');
      });
    })(importButtons[cardIdx]);
  }

  handleFileImport(fileInputCkl, window.parseCKL, 'ckl');
  handleFileImport(fileInputCklb, window.parseCKLB, 'cklb');
  handleFileImport(fileInputAnswer, window.parseAnswerXML, 'answer');

  btnBack.addEventListener('click', function () {
    importError.textContent = '';
    clearEditorNotice();
    closeBulkModal();
    closeXmlModal();
    showScreen(importScreen);
  });

  for (var j = 0; j < statusPills.length; j++) {
    (function (pill) {
      pill.addEventListener('click', function () {
        for (var idx = 0; idx < statusPills.length; idx++) {
          statusPills[idx].classList.remove('active');
        }
        pill.classList.add('active');
        App.state.filterStatus = pill.getAttribute('data-filter-status');
        refreshEditor();
      });
    })(statusPills[j]);
  }

  for (var k = 0; k < severityPills.length; k++) {
    (function (pill) {
      pill.addEventListener('click', function () {
        var severity = pill.getAttribute('data-filter-severity');
        if (pill.classList.contains('active')) {
          pill.classList.remove('active');
          App.state.filterSeverity = null;
        } else {
          for (var idx = 0; idx < severityPills.length; idx++) {
            severityPills[idx].classList.remove('active');
          }
          pill.classList.add('active');
          App.state.filterSeverity = severity;
        }
        refreshEditor();
      });
    })(severityPills[k]);
  }

  searchInput.addEventListener('input', function () {
    App.state.searchQuery = searchInput.value;
    refreshEditor();
  });

  btnClearSearch.addEventListener('click', function () {
    if (!searchInput.value) {
      return;
    }
    searchInput.value = '';
    App.state.searchQuery = '';
    refreshEditor();
    searchInput.focus();
  });

  selectAllCheckbox.addEventListener('change', function () {
    var filtered = App.getFilteredItems();
    for (var idx = 0; idx < filtered.length; idx++) {
      filtered[idx].selected = selectAllCheckbox.checked;
    }
    refreshEditor();
  });

  btnSelectFiltered.addEventListener('click', function () {
    var filtered = App.getFilteredItems();
    for (var idx = 0; idx < filtered.length; idx++) {
      filtered[idx].selected = true;
    }
    refreshEditor();
  });

  btnSelectNone.addEventListener('click', function () {
    for (var idx = 0; idx < App.state.items.length; idx++) {
      App.state.items[idx].selected = false;
    }
    refreshEditor();
  });

  expectedStatusButtons.addEventListener('click', function (e) {
    var button = e.target.closest('[data-expected-status]');
    var item = getActiveItem();
    if (!button || !item) {
      return;
    }

    item.expectedStatus = button.getAttribute('data-expected-status');
    autoSelectIfModified(item);
    refreshEditor();
  });

  statusButtons.addEventListener('click', function (e) {
    var button = e.target.closest('[data-status]');
    var item = getActiveItem();
    if (!button || !item) {
      return;
    }

    item.status = button.getAttribute('data-status');
    autoSelectIfModified(item);
    refreshEditor();
  });

  btnBulkStatus.addEventListener('click', openBulkModal);
  btnBulkCancel.addEventListener('click', closeBulkModal);
  bulkModal.querySelector('.modal-overlay').addEventListener('click', closeBulkModal);

  for (var m = 0; m < bulkButtons.length; m++) {
    (function (button) {
      button.addEventListener('click', function () {
        var filtered = App.getFilteredItems();
        var newStatus = button.getAttribute('data-bulk-status');

        for (var idx = 0; idx < filtered.length; idx++) {
          if (filtered[idx].selected) {
            filtered[idx].status = newStatus;
          }
        }

        closeBulkModal();
        refreshEditor();
        showEditorNotice('Updated the status for selected visible items.', 'success');
      });
    })(bulkButtons[m]);
  }

  btnDownload.addEventListener('click', function () {
    saveCurrentItem();
    var fileName = window.exportAnswerXML();
    if (!fileName) {
      showEditorNotice('Select at least one item before exporting.', 'warning');
      return;
    }
    showEditorNotice('Downloaded ' + fileName + '.', 'success');
  });

  btnCopyXml.addEventListener('click', function () {
    saveCurrentItem();
    var xml = window.generateAnswerXML();
    if (!xml) {
      showEditorNotice('Select at least one item before exporting.', 'warning');
      return;
    }
    copyToClipboard(xml, btnCopyXml);
  });

  btnShowXml.addEventListener('click', function () {
    saveCurrentItem();
    var xml = window.generateAnswerXML();
    if (!xml) {
      showEditorNotice('Select at least one item before exporting.', 'warning');
      return;
    }

    xmlOutput.value = xml;
    document.getElementById('xml-filename').textContent = getExportFileName();
    xmlModal.hidden = false;
    xmlOutput.focus();
  });

  btnXmlClose.addEventListener('click', closeXmlModal);
  xmlModal.querySelector('.modal-overlay').addEventListener('click', closeXmlModal);

  btnXmlSelect.addEventListener('click', function () {
    xmlOutput.focus();
    xmlOutput.select();
  });

  btnXmlCopy.addEventListener('click', function () {
    if (!xmlOutput.value) {
      return;
    }
    copyToClipboard(xmlOutput.value, btnXmlCopy);
  });

  stigShortname.addEventListener('input', function () {
    App.state.stigShortName = stigShortname.value.trim();
    updateShortNameState();
  });

  detailComment.addEventListener('blur', saveCurrentItem);

  document.addEventListener('keydown', function (e) {
    if (!editorScreen.classList.contains('active')) {
      return;
    }

    if (e.key === 'Escape') {
      if (!bulkModal.hidden) {
        closeBulkModal();
        e.preventDefault();
        return;
      }
      if (!xmlModal.hidden) {
        closeXmlModal();
        e.preventDefault();
        return;
      }
    }

    var activeTag = document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      if (e.key === '/' && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
      return;
    }

    if (e.key === '/') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }

    var filtered = App.getFilteredItems();
    if (!filtered.length) {
      return;
    }

    var currentFilteredIndex = -1;
    for (var i2 = 0; i2 < filtered.length; i2++) {
      if (filtered[i2].index === App.state.activeItemIndex) {
        currentFilteredIndex = i2;
        break;
      }
    }

    var handled = false;
    if (e.key === 'ArrowDown' || e.key === 'j') {
      if (currentFilteredIndex + 1 < filtered.length) {
        selectItem(filtered[currentFilteredIndex + 1].index);
        handled = true;
      }
    } else if (e.key === 'ArrowUp' || e.key === 'k') {
      if (currentFilteredIndex > 0) {
        selectItem(filtered[currentFilteredIndex - 1].index);
        handled = true;
      } else if (currentFilteredIndex === -1) {
        selectItem(filtered[0].index);
        handled = true;
      }
    } else if (e.key === ' ') {
      var activeItem = getActiveItem();
      if (activeItem) {
        activeItem.selected = !activeItem.selected;
        refreshEditor();
        handled = true;
      }
    }

    if (handled) {
      e.preventDefault();
      var activeRow = itemListEl.querySelector('.item-row.active');
      if (activeRow) {
        activeRow.scrollIntoView({ block: 'nearest' });
      }
    }
  });

})();
