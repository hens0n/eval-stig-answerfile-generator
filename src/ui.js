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
  var shortnameHint = document.getElementById('shortname-hint');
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
  var lastFocusedBeforeBulkModal = null;
  var lastFocusedBeforeXmlModal = null;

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
    }, tone === 'warning' ? 7000 : 3200);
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
      var isExpectedActive = expectedButtons[i].getAttribute('data-expected-status') === item.expectedStatus;
      expectedButtons[i].classList.toggle('active', isExpectedActive);
      expectedButtons[i].setAttribute('aria-pressed', isExpectedActive ? 'true' : 'false');
    }

    var overrideButtons = statusButtons.querySelectorAll('[data-status]');
    for (var j = 0; j < overrideButtons.length; j++) {
      var isOverrideActive = overrideButtons[j].getAttribute('data-status') === item.status;
      overrideButtons[j].classList.toggle('active', isOverrideActive);
      overrideButtons[j].setAttribute('aria-pressed', isOverrideActive ? 'true' : 'false');
    }
  }

  var lastFilteredIndices = [];

  function syncActiveItemToFiltered() {
    var filtered = App.getFilteredItems();
    var currentIndices = [];
    for (var i = 0; i < filtered.length; i++) {
      currentIndices.push(filtered[i].index);
    }

    if (!filtered.length) {
      App.state.activeItemIndex = -1;
      lastFilteredIndices = currentIndices;
      return;
    }

    if (currentIndices.indexOf(App.state.activeItemIndex) !== -1) {
      lastFilteredIndices = currentIndices;
      return;
    }

    var previousPos = lastFilteredIndices.indexOf(App.state.activeItemIndex);
    if (previousPos !== -1) {
      var nextPos = Math.min(previousPos, filtered.length - 1);
      App.state.activeItemIndex = filtered[nextPos].index;
    } else {
      App.state.activeItemIndex = filtered[0].index;
    }

    lastFilteredIndices = currentIndices;
  }

  function getShortNameIssue() {
    var value = stigShortname.value.trim();
    if (!value) {
      return 'ShortName is required (-ListSupportedProducts)';
    }
    if (/\s/.test(value)) {
      return 'ShortName contains spaces — verify with -ListSupportedProducts';
    }
    if (App.state.stigShortNameSource === 'fallback') {
      return 'Guessed from STIG ID — verify with -ListSupportedProducts';
    }
    return '';
  }

  function updateShortNameState() {
    var value = stigShortname.value.trim();
    var issue = getShortNameIssue();
    stigShortname.classList.toggle('is-empty', !value);
    stigShortname.classList.toggle('is-warning', Boolean(value && issue));
    if (shortnameHint) {
      shortnameHint.textContent = issue || 'Verify with -ListSupportedProducts';
    }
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
      metaRelease.textContent = /^release:/i.test(App.state.releaseInfo)
        ? App.state.releaseInfo
        : 'Release: ' + App.state.releaseInfo;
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
      searchSummary.textContent = filtered.length + (filtered.length === 1 ? ' match' : ' matches') + ' for "' + query + '"';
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
      { label: 'NaF', count: selected.byStatus.NotAFinding, cls: 'progress-naf' },
      { label: 'Open', count: selected.byStatus.Open, cls: 'progress-open' },
      { label: 'N/A', count: selected.byStatus.Not_Applicable, cls: 'progress-na' },
      { label: 'NR', count: selected.byStatus.Not_Reviewed, cls: 'progress-nr' }
    ];

    for (var i = 0; i < entries.length; i++) {
      var span = document.createElement('span');
      span.className = entries[i].cls;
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
    btnDownload.textContent = selected.total > 0
      ? 'Download Answer File (' + selected.total + (selected.total === 1 ? ' item)' : ' items)')
      : 'Download Answer File';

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
    var focusedRowIndex = null;
    var focusedWasCheckbox = false;
    var activeEl = document.activeElement;
    if (activeEl && itemListEl.contains(activeEl)) {
      var focusedRow = activeEl.closest('.item-row');
      if (focusedRow) {
        focusedRowIndex = focusedRow.getAttribute('data-index');
        focusedWasCheckbox = activeEl.classList.contains('item-checkbox');
      }
    }

    itemListEl.textContent = '';
    var filtered = App.getFilteredItems();

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'item-list-empty';
      empty.setAttribute('role', 'listitem');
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
      row.setAttribute('role', 'listitem');
      row.setAttribute('tabindex', '0');

      if (item.index === App.state.activeItemIndex) {
        row.classList.add('active');
        row.setAttribute('aria-current', 'true');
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
          if (e.target.tagName === 'INPUT') {
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            selectItem(index);
          }
        });
      })(item.index);

      itemListEl.appendChild(row);
    }

    if (focusedRowIndex !== null) {
      var restoredRow = itemListEl.querySelector('.item-row[data-index="' + focusedRowIndex + '"]');
      if (restoredRow) {
        var restoreTarget = focusedWasCheckbox ? restoredRow.querySelector('.item-checkbox') : restoredRow;
        if (restoreTarget && typeof restoreTarget.focus === 'function') {
          restoreTarget.focus();
        }
      }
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

  function saveCurrentItem(options) {
    var item = getActiveItem();
    if (!item) {
      return;
    }
    var before = item.selected;
    item.comment = detailComment.value;
    autoSelectIfModified(item);
    if (item.selected !== before) {
      if (options && options.preserveFocus) {
        var activeRow = itemListEl.querySelector('.item-row[data-index="' + item.index + '"]');
        if (activeRow) {
          activeRow.classList.toggle('dimmed', !item.selected);
          var rowCheckbox = activeRow.querySelector('.item-checkbox');
          if (rowCheckbox) {
            rowCheckbox.checked = item.selected;
          }
        }
        syncSelectionControls();
        updateSelectionSummary();
        updateProgressSummary();
        updateActionStates();
      } else {
        refreshEditor();
      }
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

  function getOpenModal() {
    if (!bulkModal.hidden) {
      return bulkModal;
    }
    if (!xmlModal.hidden) {
      return xmlModal;
    }
    return null;
  }

  function getFocusableElements(container) {
    var selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    var nodes = container.querySelectorAll(selector);
    var result = [];
    for (var idx = 0; idx < nodes.length; idx++) {
      var el = nodes[idx];
      if (!el.hidden && el.offsetParent !== null) {
        result.push(el);
      }
    }
    return result;
  }

  function restoreFocus(target, fallback) {
    var candidate = target && target.isConnected && !target.disabled ? target : fallback;
    if (candidate && !candidate.disabled && typeof candidate.focus === 'function') {
      candidate.focus();
    }
  }

  function openBulkModal() {
    if (btnBulkStatus.disabled) {
      showEditorNotice('Select at least one visible item before applying a bulk status.', 'warning');
      return;
    }
    lastFocusedBeforeBulkModal = document.activeElement;
    bulkModal.hidden = false;
    var focusable = getFocusableElements(bulkModal);
    if (focusable.length > 0) {
      focusable[0].focus();
    }
  }

  function closeBulkModal(shouldRestoreFocus) {
    if (bulkModal.hidden) {
      return;
    }
    bulkModal.hidden = true;
    var target = lastFocusedBeforeBulkModal;
    lastFocusedBeforeBulkModal = null;
    if (shouldRestoreFocus !== false) {
      restoreFocus(target, btnBulkStatus);
    }
  }

  function openXmlModal(xml) {
    lastFocusedBeforeXmlModal = document.activeElement;
    xmlOutput.value = xml;
    document.getElementById('xml-filename').textContent = window.getExportFileName();
    xmlModal.hidden = false;
    xmlOutput.focus();
  }

  function closeXmlModal(shouldRestoreFocus) {
    if (xmlModal.hidden) {
      return;
    }
    xmlModal.hidden = true;
    xmlOutput.value = '';
    var target = lastFocusedBeforeXmlModal;
    lastFocusedBeforeXmlModal = null;
    if (shouldRestoreFocus !== false) {
      restoreFocus(target, btnShowXml);
    }
  }

  function clearEditorDom() {
    stigNameEl.textContent = '';
    stigShortname.value = '';
    metaSource.textContent = '';
    metaRelease.textContent = '';
    metaRelease.hidden = true;
    metaVisible.textContent = '';
    searchInput.value = '';
    btnClearSearch.hidden = true;
    btnClearSearch.disabled = true;
    searchSummary.textContent = 'Press / to focus search';
    selectionSummary.textContent = '';
    itemListEl.textContent = '';
    progressSummary.textContent = '';
    detailVulnId.textContent = '';
    detailIds.textContent = '';
    detailTitle.textContent = '';
    detailCheckText.textContent = '';
    detailFixText.textContent = '';
    detailFindingDetails.textContent = '';
    detailFindingSection.hidden = true;
    detailComment.value = '';
    xmlOutput.value = '';
    document.getElementById('xml-filename').textContent = '';
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
    lastFilteredIndices = [];
    setDetailPlaceholder('Select a vulnerability to view details.', 'Use arrow keys or j/k to move through the list.');
    updateShortNameState();
  }

  function generateXmlWithNotice() {
    saveCurrentItem();
    try {
      var xml = window.generateAnswerXML();
      if (!xml) {
        showEditorNotice('Select at least one item before exporting.', 'warning');
        return null;
      }
      return xml;
    } catch (err) {
      showEditorNotice('Export error: ' + err.message, 'warning');
      return null;
    }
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
    var previousFocus = document.activeElement;
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.className = 'clipboard-fallback';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.select();

    try {
      showCopyFeedback(feedbackBtn, document.execCommand('copy'));
    } catch (e) {
      showCopyFeedback(feedbackBtn, false);
    }

    document.body.removeChild(textarea);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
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
      var isAll = statusPills[i].getAttribute('data-filter-status') === 'all';
      statusPills[i].classList.toggle('active', isAll);
      statusPills[i].setAttribute('aria-pressed', isAll ? 'true' : 'false');
    }

    for (var j = 0; j < severityPills.length; j++) {
      severityPills[j].classList.remove('active');
      severityPills[j].setAttribute('aria-pressed', 'false');
    }
  }

  function enterEditor(message, tone) {
    stigNameEl.textContent = App.state.stigName || App.state.sourceFile || 'Untitled';
    stigShortname.value = App.state.stigShortName || '';
    App.state.activeItemIndex = -1;
    lastFilteredIndices = [];
    searchInput.value = '';
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
    resetFilterControls();
    clearEditorNotice();
    showScreen(editorScreen);
    refreshEditor();

    if (message) {
      showEditorNotice(message, tone || 'success');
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
        var loadedMsg = 'Loaded ' + App.state.items.length + (App.state.items.length === 1 ? ' vulnerability' : ' vulnerabilities') + ' from ' + file.name + '.';
        var tone = 'success';
        if (App.state.skippedStigNames.length > 0) {
          loadedMsg += ' Warning: skipped ' + App.state.skippedStigNames.length + ' additional STIG(s) (' + App.state.skippedStigNames.join(', ') + '). Only the first STIG was loaded.';
          tone = 'warning';
        }
        enterEditor(loadedMsg, tone);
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
    if (isFileDrag(e)) {
      e.preventDefault();
      if (!importScreen.classList.contains('active') && e.dataTransfer) {
        e.dataTransfer.dropEffect = 'none';
      }
    }
  });

  window.addEventListener('drop', function (e) {
    if (isFileDrag(e)) {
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
    saveCurrentItem();
    if (App.hasUnsavedChanges() && !window.confirm('Discard unsaved edits and clear all loaded data from memory?')) {
      return;
    }
    importError.textContent = '';
    clearEditorNotice();
    closeBulkModal(false);
    closeXmlModal(false);
    App.clearData();
    clearEditorDom();
    showScreen(importScreen);
  });

  window.addEventListener('beforeunload', function (e) {
    if (editorScreen.classList.contains('active') && App.hasUnsavedChanges()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  for (var j = 0; j < statusPills.length; j++) {
    (function (pill) {
      pill.addEventListener('click', function () {
        for (var idx = 0; idx < statusPills.length; idx++) {
          statusPills[idx].classList.remove('active');
          statusPills[idx].setAttribute('aria-pressed', 'false');
        }
        pill.classList.add('active');
        pill.setAttribute('aria-pressed', 'true');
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
          pill.setAttribute('aria-pressed', 'false');
          App.state.filterSeverity = null;
        } else {
          for (var idx = 0; idx < severityPills.length; idx++) {
            severityPills[idx].classList.remove('active');
            severityPills[idx].setAttribute('aria-pressed', 'false');
          }
          pill.classList.add('active');
          pill.setAttribute('aria-pressed', 'true');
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
  btnBulkCancel.addEventListener('click', function () {
    closeBulkModal();
  });
  bulkModal.querySelector('.modal-overlay').addEventListener('click', function () {
    closeBulkModal();
  });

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
    var fileName;
    try {
      fileName = window.exportAnswerXML();
    } catch (err) {
      showEditorNotice('Export error: ' + err.message, 'warning');
      return;
    }
    if (!fileName) {
      showEditorNotice('Select at least one item before exporting.', 'warning');
      return;
    }
    var shortNameIssue = getShortNameIssue();
    var msg = 'Download triggered for ' + fileName + '. If blocked by browser policy, use Show XML.';
    if (shortNameIssue && (!App.state.stigShortName || /\s/.test(App.state.stigShortName))) {
      msg = shortNameIssue + '. ' + msg;
      showEditorNotice(msg, 'warning');
    } else {
      showEditorNotice(msg, 'success');
    }
  });

  btnCopyXml.addEventListener('click', function () {
    var xml = generateXmlWithNotice();
    if (!xml) {
      return;
    }
    copyToClipboard(xml, btnCopyXml);
  });

  btnShowXml.addEventListener('click', function () {
    var xml = generateXmlWithNotice();
    if (!xml) {
      return;
    }

    openXmlModal(xml);
  });

  btnXmlClose.addEventListener('click', function () {
    closeXmlModal();
  });
  xmlModal.querySelector('.modal-overlay').addEventListener('click', function () {
    closeXmlModal();
  });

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
    App.state.stigShortNameSource = 'manual';
    updateShortNameState();
  });

  detailComment.addEventListener('input', function () {
    saveCurrentItem({ preserveFocus: true });
  });
  detailComment.addEventListener('blur', function () {
    saveCurrentItem();
  });

  document.addEventListener('keydown', function (e) {
    if (!editorScreen.classList.contains('active')) {
      return;
    }

    var openModal = getOpenModal();
    if (openModal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (openModal === bulkModal) {
          closeBulkModal();
        } else {
          closeXmlModal();
        }
        return;
      }

      if (e.key === 'Tab') {
        var focusable = getFocusableElements(openModal);
        if (!focusable.length) {
          e.preventDefault();
          return;
        }
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !openModal.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !openModal.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
      return;
    }

    var activeEl = document.activeElement;
    var activeTag = activeEl ? activeEl.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT' || (activeEl && activeEl.isContentEditable)) {
      return;
    }

    if (e.key === ' ' && (activeTag === 'BUTTON' || activeTag === 'SUMMARY' || activeTag === 'A' || (activeEl && activeEl.getAttribute('role') === 'button'))) {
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
      var focusedRow = activeEl && activeEl.closest ? activeEl.closest('.item-row') : null;
      var toggleItem = focusedRow
        ? App.state.items[parseInt(focusedRow.getAttribute('data-index'), 10)]
        : getActiveItem();
      if (toggleItem) {
        toggleItem.selected = !toggleItem.selected;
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
