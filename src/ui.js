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
  var metaReference = document.getElementById('meta-reference');
  var stigPickerGroup = document.getElementById('stig-picker-group');
  var stigPicker = document.getElementById('stig-picker');
  var btnLoadReference = document.getElementById('btn-load-reference');
  var fileInputReference = document.getElementById('file-input-reference');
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
  var bulkModalHint = document.getElementById('bulk-modal-hint');
  var bulkExpectedStatus = document.getElementById('bulk-expected-status');
  var bulkOverrideStatus = document.getElementById('bulk-override-status');
  var bulkCommentMode = document.getElementById('bulk-comment-mode');
  var bulkCommentGroup = document.getElementById('bulk-comment-group');
  var bulkCommentText = document.getElementById('bulk-comment-text');
  var bulkError = document.getElementById('bulk-error');
  var btnBulkApply = document.getElementById('btn-bulk-apply');
  var btnBulkCancel = document.getElementById('btn-bulk-cancel');
  var xmlModal = document.getElementById('xml-modal');
  var xmlWarning = document.getElementById('xml-warning');
  var xmlOutput = document.getElementById('xml-output');
  var btnXmlCopy = document.getElementById('btn-xml-copy');
  var btnXmlSelect = document.getElementById('btn-xml-select');
  var btnXmlClose = document.getElementById('btn-xml-close');
  var importButtons = [btnImportCkl, btnImportCklb, btnImportAnswer];
  var statusPills = document.querySelectorAll('[data-filter-status]');
  var severityPills = document.querySelectorAll('[data-filter-severity]');
  var qaPills = document.querySelectorAll('[data-filter-qa]');
  var noticeTimer = null;
  var searchDebounceTimer = null;
  var blurRefreshTimer = null;
  var copyButtonState = Object.create(null);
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
    if (sourceType === 'answer-xml') return 'Answer XML';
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

  function getExportShortNameWarning() {
    var shortName = (App.state.stigShortName || '').trim();
    if (!shortName || /\s/.test(shortName)) {
      return getShortNameIssue();
    }
    return '';
  }

  function updateShortNameState() {
    var value = stigShortname.value.trim();
    var issue = getShortNameIssue();
    var isInvalid = !value || /\s/.test(value);
    stigShortname.classList.toggle('is-empty', !value);
    stigShortname.classList.toggle('is-warning', Boolean(value && issue));
    stigShortname.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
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

    var qaCounts = App.getQaCounts();
    document.getElementById('count-qa-selected').textContent = qaCounts.selected;
    document.getElementById('count-qa-modified').textContent = qaCounts.modified;
    document.getElementById('count-qa-override').textContent = qaCounts.override;
    document.getElementById('count-qa-nocomment').textContent = qaCounts.noComment;
  }

  function updateStigPicker() {
    var list = App.state.stigList || [];
    if (list.length <= 1) {
      stigPickerGroup.hidden = true;
      stigPicker.textContent = '';
      return;
    }

    stigPicker.textContent = '';
    for (var i = 0; i < list.length; i++) {
      var option = document.createElement('option');
      option.value = String(list[i].index);
      option.textContent = list[i].name + ' (' + list[i].ruleCount + ')';
      option.selected = list[i].index === App.state.activeStigIndex;
      stigPicker.appendChild(option);
    }
    stigPickerGroup.hidden = false;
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

    var isAnswerXml = App.state.sourceType === 'answer-xml';
    btnLoadReference.hidden = !isAnswerXml;
    btnLoadReference.textContent = App.state.referenceFile ? 'Replace Reference CKL/CKLB' : 'Load Reference CKL/CKLB';
    if (App.state.referenceFile) {
      metaReference.hidden = false;
      metaReference.textContent = 'Ref: ' + App.state.referenceFile;
    } else {
      metaReference.hidden = true;
      metaReference.textContent = '';
    }

    updateStigPicker();
  }

  function updateSearchSummary() {
    var filtered = App.getFilteredItems();
    var query = App.state.searchQuery.trim();
    var filterCount = (App.state.filterStatus !== 'all' ? 1 : 0)
      + (App.state.filterSeverity ? 1 : 0)
      + (App.state.filterQa !== 'all' ? 1 : 0);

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
    btnBulkStatus.textContent = visibleSelected > 0 ? 'Bulk Edit (' + visibleSelected + ')' : 'Bulk Edit';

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

  function appendRowIndicators(topEl, item) {
    if (App.isItemOverride(item)) {
      var ovr = document.createElement('span');
      ovr.className = 'item-badge badge-ovr';
      ovr.title = 'Expected ' + App.statusLabel(item.expectedStatus) + ' -> Override ' + App.statusLabel(item.status);
      ovr.textContent = 'OVR';
      topEl.appendChild(ovr);
    }
    if (App.isItemModified(item)) {
      var mod = document.createElement('span');
      mod.className = 'item-badge badge-mod';
      mod.title = 'Modified from imported value';
      mod.textContent = 'MOD';
      topEl.appendChild(mod);
    }
    if (item.selected && App.isItemMissingComment(item)) {
      var nc = document.createElement('span');
      nc.className = 'item-badge badge-no-comment';
      nc.title = 'Selected item has no comment';
      nc.textContent = 'No comment';
      topEl.appendChild(nc);
    }
  }

  function renderItemList(options) {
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

    var rovingRowIndex = filtered[0].index;
    for (var ri = 0; ri < filtered.length; ri++) {
      if (filtered[ri].index === App.state.activeItemIndex) {
        rovingRowIndex = filtered[ri].index;
        break;
      }
    }

    var fragment = document.createDocumentFragment();
    for (var i = 0; i < filtered.length; i++) {
      var item = filtered[i];
      var isRovingTabStop = item.index === rovingRowIndex;
      var row = document.createElement('div');
      row.className = 'item-row';
      row.setAttribute('data-index', item.index);
      row.setAttribute('role', 'listitem');
      row.setAttribute('tabindex', isRovingTabStop ? '0' : '-1');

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
      checkbox.setAttribute('tabindex', isRovingTabStop ? '0' : '-1');
      checkbox.setAttribute('aria-label', 'Select ' + (item.vulnId || item.title || 'item'));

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
      appendRowIndicators(top, item);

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
      fragment.appendChild(row);
    }

    itemListEl.appendChild(fragment);

    var focusTargetIndex = null;
    if (options && options.focusActiveRow && App.state.activeItemIndex >= 0) {
      focusTargetIndex = String(App.state.activeItemIndex);
      focusedWasCheckbox = false;
    } else if (focusedRowIndex !== null) {
      focusTargetIndex = focusedRowIndex;
    }

    if (focusTargetIndex !== null) {
      var restoredRow = itemListEl.querySelector('.item-row[data-index="' + focusTargetIndex + '"]');
      if (!restoredRow && App.state.activeItemIndex >= 0) {
        restoredRow = itemListEl.querySelector('.item-row[data-index="' + App.state.activeItemIndex + '"]');
      }
      if (restoredRow) {
        var restoreTarget = focusedWasCheckbox ? restoredRow.querySelector('.item-checkbox') : restoredRow;
        if (restoreTarget && typeof restoreTarget.focus === 'function') {
          restoreTarget.focus();
        }
      }
    }

    syncSelectionControls();
  }

  function updateRowIndicators(item) {
    var activeRow = itemListEl.querySelector('.item-row[data-index="' + item.index + '"]');
    if (!activeRow) {
      return;
    }
    activeRow.classList.toggle('dimmed', !item.selected);
    var rowCheckbox = activeRow.querySelector('.item-checkbox');
    if (rowCheckbox) {
      rowCheckbox.checked = item.selected;
    }
    var top = activeRow.querySelector('.item-top');
    if (top) {
      var oldFlags = top.querySelectorAll('.badge-mod, .badge-ovr, .badge-no-comment');
      for (var i = 0; i < oldFlags.length; i++) {
        top.removeChild(oldFlags[i]);
      }
      appendRowIndicators(top, item);
    }
  }

  function clearBlurRefreshTimer() {
    if (blurRefreshTimer) {
      clearTimeout(blurRefreshTimer);
      blurRefreshTimer = null;
    }
  }

  function resetCopyButtonFeedback() {
    var ids = Object.keys(copyButtonState);
    for (var i = 0; i < ids.length; i++) {
      var entry = copyButtonState[ids[i]];
      if (entry.timer) {
        clearTimeout(entry.timer);
      }
      if (entry.button) {
        entry.button.textContent = entry.originalLabel;
      }
    }
    copyButtonState = Object.create(null);
  }

  function refreshEditor() {
    clearBlurRefreshTimer();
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

  function syncLiveCommentUi(item) {
    updateRowIndicators(item);
    updateCounts();
    syncSelectionControls();
    updateSelectionSummary();
    updateProgressSummary();
    updateActionStates();
  }

  function saveCurrentItem(options) {
    var item = getActiveItem();
    if (!item) {
      return;
    }
    var beforeSelected = item.selected;
    var beforeComment = item.comment;
    var beforeModified = App.isItemModified(item);
    var beforeMissingComment = App.isItemMissingComment(item);
    item.comment = detailComment.value;
    autoSelectIfModified(item);
    var selectionChanged = item.selected !== beforeSelected;
    var commentChanged = item.comment !== beforeComment;
    var qaChanged = beforeModified !== App.isItemModified(item)
      || beforeMissingComment !== App.isItemMissingComment(item);

    if (options && options.preserveFocus) {
      if (selectionChanged || commentChanged) {
        syncLiveCommentUi(item);
      }
    } else if (options && options.onBlur) {
      if (selectionChanged || commentChanged) {
        syncLiveCommentUi(item);
      }
      var needsQaRefresh = selectionChanged
        || (qaChanged && (App.state.filterQa === 'modified' || App.state.filterQa === 'no-comment'));
      if (needsQaRefresh) {
        clearBlurRefreshTimer();
        blurRefreshTimer = setTimeout(function () {
          blurRefreshTimer = null;
          refreshEditor();
        }, 0);
      }
    } else if (selectionChanged) {
      refreshEditor();
    } else if (commentChanged) {
      syncLiveCommentUi(item);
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

  function selectItem(index, options) {
    saveCurrentItem();
    App.state.activeItemIndex = index;
    renderItemList(options);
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

  function setBulkError(message) {
    bulkError.textContent = message || '';
    bulkError.hidden = !message;
  }

  function clearBulkError() {
    bulkError.textContent = '';
    bulkError.hidden = true;
  }

  function syncBulkCommentVisibility() {
    var showText = bulkCommentMode.value === 'replace' || bulkCommentMode.value === 'append';
    bulkCommentGroup.hidden = !showText;
  }

  function openBulkModal() {
    if (btnBulkStatus.disabled) {
      showEditorNotice('Select at least one visible item before applying a bulk edit.', 'warning');
      return;
    }
    bulkExpectedStatus.value = '';
    bulkOverrideStatus.value = '';
    bulkCommentMode.value = 'keep';
    bulkCommentText.value = '';
    clearBulkError();
    syncBulkCommentVisibility();

    var visibleSelected = countSelected(App.getFilteredItems());
    var hiddenSelected = App.getSelectedCount().total - visibleSelected;
    var hint = 'Apply changes to ' + visibleSelected + (visibleSelected === 1 ? ' selected visible item.' : ' selected visible items.');
    if (hiddenSelected > 0) {
      hint += ' ' + hiddenSelected + (hiddenSelected === 1 ? ' selected item hidden by filters will not be changed.' : ' selected items hidden by filters will not be changed.');
    }
    bulkModalHint.textContent = hint;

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
    bulkCommentText.value = '';
    clearBulkError();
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
    var shortNameWarning = getExportShortNameWarning();
    xmlWarning.textContent = shortNameWarning;
    xmlWarning.hidden = !shortNameWarning;
    xmlModal.hidden = false;
    xmlOutput.focus();
  }

  function closeXmlModal(shouldRestoreFocus) {
    if (xmlModal.hidden) {
      return;
    }
    xmlModal.hidden = true;
    xmlOutput.value = '';
    xmlWarning.textContent = '';
    xmlWarning.hidden = true;
    var target = lastFocusedBeforeXmlModal;
    lastFocusedBeforeXmlModal = null;
    if (shouldRestoreFocus !== false) {
      restoreFocus(target, btnShowXml);
    }
  }

  function clearEditorDom() {
    clearBlurRefreshTimer();
    resetCopyButtonFeedback();
    stigNameEl.textContent = '';
    stigShortname.value = '';
    metaSource.textContent = '';
    metaRelease.textContent = '';
    metaRelease.hidden = true;
    metaVisible.textContent = '';
    metaReference.textContent = '';
    metaReference.hidden = true;
    stigPicker.textContent = '';
    stigPickerGroup.hidden = true;
    btnLoadReference.hidden = true;
    searchInput.value = '';
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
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
    bulkExpectedStatus.value = '';
    bulkOverrideStatus.value = '';
    bulkCommentMode.value = 'keep';
    bulkCommentText.value = '';
    bulkModalHint.textContent = 'Apply changes to all selected items in the current filter.';
    clearBulkError();
    xmlOutput.value = '';
    xmlWarning.textContent = '';
    xmlWarning.hidden = true;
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
    var key = button.id || button.className;
    var entry = copyButtonState[key];
    if (!entry) {
      entry = { button: button, originalLabel: button.textContent, timer: null };
      copyButtonState[key] = entry;
    }
    if (entry.timer) {
      clearTimeout(entry.timer);
    }
    button.textContent = success ? 'Copied!' : 'Copy failed';
    entry.timer = setTimeout(function () {
      entry.timer = null;
      button.textContent = entry.originalLabel;
    }, 1800);

    if (success) {
      var shortNameWarning = getExportShortNameWarning();
      if (shortNameWarning) {
        showEditorNotice(shortNameWarning + '. XML copied to the clipboard.', 'warning');
      } else {
        showEditorNotice('XML copied to the clipboard.', 'success');
      }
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

    for (var q = 0; q < qaPills.length; q++) {
      qaPills[q].classList.remove('active');
      qaPills[q].setAttribute('aria-pressed', 'false');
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
        var rawText = e.target.result;
        var parsed = parserFn(rawText, file.name, 0);
        parsed.sourceFile = file.name;
        parsed.sourceType = sourceType;
        if (parsed.stigList && parsed.stigList.length > 1) {
          parsed.rawSourceContent = rawText;
        }
        App.loadData(parsed);
        var loadedMsg = 'Loaded ' + App.state.items.length + (App.state.items.length === 1 ? ' vulnerability' : ' vulnerabilities') + ' from ' + file.name + '.';
        var tone = 'success';
        if (App.state.stigList.length > 1) {
          loadedMsg += ' This file contains ' + App.state.stigList.length + ' STIGs — use the STIG picker in the toolbar to switch.';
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
      return { parser: window.parseAnswerXML, sourceType: 'answer-xml' };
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
  handleFileImport(fileInputAnswer, window.parseAnswerXML, 'answer-xml');

  itemListEl.addEventListener('change', function (e) {
    if (!e.target.classList || !e.target.classList.contains('item-checkbox')) {
      return;
    }
    var row = e.target.closest('.item-row');
    if (!row) {
      return;
    }
    var item = App.state.items[parseInt(row.getAttribute('data-index'), 10)];
    if (!item) {
      return;
    }
    item.selected = e.target.checked;
    refreshEditor();
  });

  itemListEl.addEventListener('click', function (e) {
    if (e.target.tagName === 'INPUT') {
      return;
    }
    var row = e.target.closest('.item-row');
    if (!row || !row.hasAttribute('data-index')) {
      return;
    }
    selectItem(parseInt(row.getAttribute('data-index'), 10));
  });

  itemListEl.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.key !== 'Enter') {
      return;
    }
    var row = e.target.closest('.item-row');
    if (!row || !row.hasAttribute('data-index')) {
      return;
    }
    e.preventDefault();
    selectItem(parseInt(row.getAttribute('data-index'), 10), { focusActiveRow: true });
  });

  stigPicker.addEventListener('change', function () {
    saveCurrentItem();
    var targetIndex = parseInt(stigPicker.value, 10);
    if (isNaN(targetIndex) || targetIndex === App.state.activeStigIndex) {
      return;
    }
    if (App.hasUnsavedChanges() && !window.confirm('Discard unsaved edits and switch to the selected STIG?')) {
      stigPicker.value = String(App.state.activeStigIndex);
      return;
    }
    var raw = App.state.rawSourceContent;
    var sourceFile = App.state.sourceFile;
    var sourceType = App.state.sourceType;
    var parserFn = sourceType === 'cklb' ? window.parseCKLB : window.parseCKL;
    try {
      var parsed = parserFn(raw, sourceFile, targetIndex);
      parsed.sourceFile = sourceFile;
      parsed.sourceType = sourceType;
      parsed.rawSourceContent = raw;
      App.loadData(parsed);
      enterEditor('Switched to ' + App.state.stigName + ' (' + App.state.items.length + (App.state.items.length === 1 ? ' rule' : ' rules') + ').', 'success');
    } catch (err) {
      showEditorNotice('Error switching STIG: ' + err.message, 'warning');
      stigPicker.value = String(App.state.activeStigIndex);
    }
  });

  btnLoadReference.addEventListener('click', function () {
    fileInputReference.value = '';
    fileInputReference.click();
  });

  fileInputReference.addEventListener('change', function () {
    var file = fileInputReference.files[0];
    if (!file) {
      return;
    }
    var lower = file.name.toLowerCase();
    var parserFn = lower.endsWith('.cklb') ? window.parseCKLB : (lower.endsWith('.ckl') ? window.parseCKL : null);
    if (!parserFn) {
      showEditorNotice('Unsupported reference file type. Please choose a .ckl or .cklb file.', 'warning');
      return;
    }

    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var text = e.target.result;
        var parsedRef = parserFn(text, file.name, 'all');
        var result = App.mergeReferenceChecklist(parsedRef.items, file.name);
        refreshEditor();
        if (result.matched > 0) {
          showEditorNotice('Enriched ' + result.matched + ' of ' + result.total + ' answer entries from ' + file.name + '.', 'success');
        } else {
          showEditorNotice('No matching Vuln IDs found in ' + file.name + '.', 'warning');
        }
      } catch (err) {
        showEditorNotice('Error loading reference checklist: ' + err.message, 'warning');
      }
    };
    reader.onerror = function () {
      showEditorNotice('Error reading reference checklist file.', 'warning');
    };
    reader.readAsText(file);
  });

  btnBack.addEventListener('click', function () {
    saveCurrentItem();
    if (App.hasUnsavedChanges() && !window.confirm('Discard unsaved edits and clear all loaded data from memory?')) {
      return;
    }
    importError.textContent = '';
    fileInputCkl.value = '';
    fileInputCklb.value = '';
    fileInputAnswer.value = '';
    fileInputReference.value = '';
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

  for (var q = 0; q < qaPills.length; q++) {
    (function (pill) {
      pill.addEventListener('click', function () {
        var qa = pill.getAttribute('data-filter-qa');
        if (pill.classList.contains('active')) {
          pill.classList.remove('active');
          pill.setAttribute('aria-pressed', 'false');
          App.state.filterQa = 'all';
        } else {
          for (var idx = 0; idx < qaPills.length; idx++) {
            qaPills[idx].classList.remove('active');
            qaPills[idx].setAttribute('aria-pressed', 'false');
          }
          pill.classList.add('active');
          pill.setAttribute('aria-pressed', 'true');
          App.state.filterQa = qa;
        }
        refreshEditor();
      });
    })(qaPills[q]);
  }

  searchInput.addEventListener('input', function () {
    var value = searchInput.value;
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }
    searchDebounceTimer = setTimeout(function () {
      searchDebounceTimer = null;
      App.state.searchQuery = value;
      refreshEditor();
    }, 120);
  });

  searchInput.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') {
      return;
    }
    e.preventDefault();
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    if (searchInput.value || App.state.searchQuery) {
      searchInput.value = '';
      App.state.searchQuery = '';
      refreshEditor();
      searchInput.focus();
    } else {
      var targetRow = itemListEl.querySelector('.item-row.active') || itemListEl.querySelector('.item-row');
      if (targetRow && typeof targetRow.focus === 'function') {
        targetRow.focus();
      } else {
        searchInput.blur();
      }
    }
  });

  btnClearSearch.addEventListener('click', function () {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    if (!searchInput.value && !App.state.searchQuery) {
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

  bulkExpectedStatus.addEventListener('change', clearBulkError);
  bulkOverrideStatus.addEventListener('change', clearBulkError);
  bulkCommentMode.addEventListener('change', function () {
    clearBulkError();
    syncBulkCommentVisibility();
  });
  bulkCommentText.addEventListener('input', clearBulkError);

  btnBulkStatus.addEventListener('click', openBulkModal);
  btnBulkCancel.addEventListener('click', function () {
    closeBulkModal();
  });
  bulkModal.querySelector('.modal-overlay').addEventListener('click', function () {
    closeBulkModal();
  });

  btnBulkApply.addEventListener('click', function () {
    var newExpected = bulkExpectedStatus.value;
    var newOverride = bulkOverrideStatus.value;
    var commentMode = bulkCommentMode.value;
    var commentValue = bulkCommentText.value;

    if (!newExpected && !newOverride && commentMode === 'keep') {
      setBulkError('Choose at least one field to update.');
      return;
    }

    if ((commentMode === 'replace' || commentMode === 'append') && !commentValue.trim()) {
      setBulkError(commentMode === 'replace'
        ? 'Enter comment text to replace with, or choose "Clear comment" to remove comments.'
        : 'Enter comment text to append, or set Comment to "Keep current".');
      bulkCommentText.focus();
      return;
    }

    saveCurrentItem();
    var filtered = App.getFilteredItems();
    var selectedVisible = 0;
    var changed = 0;
    for (var idx = 0; idx < filtered.length; idx++) {
      var item = filtered[idx];
      if (!item.selected) {
        continue;
      }
      selectedVisible++;
      var beforeExpected = item.expectedStatus;
      var beforeStatus = item.status;
      var beforeComment = item.comment;

      if (newExpected) {
        item.expectedStatus = newExpected;
      }
      if (newOverride) {
        item.status = newOverride;
      }
      if (commentMode === 'replace') {
        item.comment = commentValue;
      } else if (commentMode === 'append') {
        item.comment = item.comment ? (item.comment + '\n' + commentValue) : commentValue;
      } else if (commentMode === 'clear') {
        item.comment = '';
      }

      if (item.expectedStatus !== beforeExpected
          || item.status !== beforeStatus
          || item.comment !== beforeComment) {
        changed++;
      }
    }

    closeBulkModal();
    refreshEditor();
    if (changed === 0) {
      showEditorNotice('No selected visible items needed changes.', 'success');
    } else if (changed < selectedVisible) {
      showEditorNotice('Updated ' + changed + ' of ' + selectedVisible + ' selected visible items.', 'success');
    } else {
      showEditorNotice('Updated ' + changed + (changed === 1 ? ' selected visible item.' : ' selected visible items.'), 'success');
    }
  });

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
    var shortNameWarning = getExportShortNameWarning();
    var msg = 'Download triggered for ' + fileName + '. If blocked by browser policy, use Show XML.';
    if (shortNameWarning) {
      msg = shortNameWarning + '. ' + msg;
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
    var shortNameWarning = getExportShortNameWarning();
    if (shortNameWarning) {
      showEditorNotice(shortNameWarning + '.', 'warning');
    }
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

  detailComment.addEventListener('focus', clearBlurRefreshTimer);
  detailComment.addEventListener('input', function () {
    saveCurrentItem({ preserveFocus: true });
  });
  detailComment.addEventListener('blur', function () {
    saveCurrentItem({ onBlur: true });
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

    var listHasFocus = Boolean(activeEl && itemListEl.contains(activeEl));
    var handled = false;
    if (e.key === 'ArrowDown' || e.key === 'j') {
      if (currentFilteredIndex + 1 < filtered.length) {
        selectItem(filtered[currentFilteredIndex + 1].index, { focusActiveRow: listHasFocus });
        handled = true;
      }
    } else if (e.key === 'ArrowUp' || e.key === 'k') {
      if (currentFilteredIndex > 0) {
        selectItem(filtered[currentFilteredIndex - 1].index, { focusActiveRow: listHasFocus });
        handled = true;
      } else if (currentFilteredIndex === -1) {
        selectItem(filtered[0].index, { focusActiveRow: listHasFocus });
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
