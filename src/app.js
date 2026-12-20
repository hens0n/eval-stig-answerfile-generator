(function () {
  'use strict';

  var state = {
    stigName: '',
    stigShortName: '',
    originalStigShortName: '',
    stigShortNameSource: '',
    releaseInfo: '',
    sourceFile: '',
    sourceType: '',
    referenceFile: '',
    stigList: [],
    activeStigIndex: 0,
    rawSourceContent: '',
    skippedStigNames: [],
    items: [],
    activeItemIndex: -1,
    filterStatus: 'all',
    filterSeverity: null,
    filterQa: 'all',
    searchQuery: ''
  };

  function isItemModified(item) {
    return item.status !== item.originalStatus
      || item.expectedStatus !== item.originalExpectedStatus
      || item.comment !== item.originalComment;
  }

  function isItemOverride(item) {
    return Boolean(item.expectedStatus) && item.expectedStatus !== item.status;
  }

  function isItemMissingComment(item) {
    return !String(item.comment || '').trim();
  }

  function stripBom(str) {
    return typeof str === 'string' && str.charCodeAt(0) === 0xFEFF ? str.slice(1) : str;
  }

  function normalizeStatus(raw) {
    var s = String(raw || '').toLowerCase().replace(/[\s_-]/g, '');
    if (s === 'notafinding' || s === 'nf' || s === 'pass') return 'NotAFinding';
    if (s === 'open' || s === 'o' || s === 'fail') return 'Open';
    if (s === 'notapplicable' || s === 'na') return 'Not_Applicable';
    if (s === 'notreviewed' || s === 'nr' || s === 'notchecked' || !s) return 'Not_Reviewed';
    return String(raw);
  }

  function normalizeSeverity(raw) {
    var s = String(raw || '').toLowerCase().replace(/[\s_-]/g, '');
    if (s === 'high' || s === 'cati' || s === 'cat1') return 'high';
    if (s === 'low' || s === 'catiii' || s === 'cat3') return 'low';
    return 'medium';
  }

  function loadData(parsed) {
    state.stigName = parsed.stigName || '';
    state.stigShortName = parsed.stigShortName || '';
    state.originalStigShortName = state.stigShortName;
    state.stigShortNameSource = parsed.stigShortNameSource || '';
    state.releaseInfo = parsed.releaseInfo || '';
    state.sourceFile = parsed.sourceFile || '';
    state.sourceType = parsed.sourceType || '';
    state.referenceFile = '';
    state.stigList = Array.isArray(parsed.stigList) ? parsed.stigList.slice() : [];
    state.activeStigIndex = typeof parsed.activeStigIndex === 'number' ? parsed.activeStigIndex : 0;
    state.rawSourceContent = state.stigList.length > 1 ? (parsed.rawSourceContent || '') : '';
    state.skippedStigNames = Array.isArray(parsed.skippedStigNames) ? parsed.skippedStigNames.slice() : [];
    state.items = (parsed.items || []).map(function (item, i) {
      var status = item.status || 'Not_Reviewed';
      var expectedStatus = item.expectedStatus !== undefined ? item.expectedStatus : status;
      var comment = item.comment || '';
      return {
        index: i,
        vulnId: item.vulnId || '',
        ruleId: item.ruleId || '',
        stigId: item.stigId || '',
        severity: item.severity || 'medium',
        title: item.title || '',
        description: item.description || '',
        checkText: item.checkText || '',
        fixText: item.fixText || '',
        findingDetails: item.findingDetails || '',
        expectedStatus: expectedStatus,
        status: status,
        comment: comment,
        answerKeyName: item.answerKeyName || 'DEFAULT',
        answerIndex: item.answerIndex || '1',
        validationCode: item.validationCode || '',
        validFalseStatus: item.validFalseStatus || '',
        validFalseComment: item.validFalseComment || '',
        extraAnswers: Array.isArray(item.extraAnswers) ? item.extraAnswers : [],
        extraAnswerKeys: Array.isArray(item.extraAnswerKeys) ? item.extraAnswerKeys : [],
        originalExpectedStatus: expectedStatus,
        originalStatus: status,
        originalComment: comment,
        selected: item.selected !== undefined ? item.selected : false
      };
    });
    state.activeItemIndex = -1;
    state.filterStatus = 'all';
    state.filterSeverity = null;
    state.filterQa = 'all';
    state.searchQuery = '';
  }

  function clearData() {
    state.stigName = '';
    state.stigShortName = '';
    state.originalStigShortName = '';
    state.stigShortNameSource = '';
    state.releaseInfo = '';
    state.sourceFile = '';
    state.sourceType = '';
    state.referenceFile = '';
    state.stigList = [];
    state.activeStigIndex = 0;
    state.rawSourceContent = '';
    state.skippedStigNames = [];
    state.items = [];
    state.activeItemIndex = -1;
    state.filterStatus = 'all';
    state.filterSeverity = null;
    state.filterQa = 'all';
    state.searchQuery = '';
  }

  function mergeReferenceChecklist(refItems, refFileName) {
    var byVuln = Object.create(null);
    for (var i = 0; i < (refItems || []).length; i++) {
      var ref = refItems[i];
      var key = String(ref.vulnId || '').trim().toUpperCase();
      if (key && !byVuln[key]) {
        byVuln[key] = ref;
      }
    }

    var matched = 0;
    for (var j = 0; j < state.items.length; j++) {
      var item = state.items[j];
      var itemKey = String(item.vulnId || '').trim().toUpperCase();
      var hit = itemKey ? byVuln[itemKey] : null;
      if (!hit) {
        continue;
      }
      matched++;
      item.ruleId = hit.ruleId || item.ruleId;
      item.stigId = hit.stigId || item.stigId;
      item.severity = hit.severity || item.severity;
      item.title = hit.title || item.title;
      item.description = hit.description || item.description;
      item.checkText = hit.checkText || item.checkText;
      item.fixText = hit.fixText || item.fixText;
      item.findingDetails = hit.findingDetails || item.findingDetails;
    }

    if (matched > 0) {
      state.referenceFile = refFileName || '';
    }

    return { matched: matched, total: state.items.length };
  }

  function hasUnsavedChanges() {
    if (state.stigShortName !== state.originalStigShortName) {
      return true;
    }
    for (var i = 0; i < state.items.length; i++) {
      if (isItemModified(state.items[i])) {
        return true;
      }
    }
    return false;
  }

  function getFilteredItems() {
    return state.items.filter(function (item) {
      if (state.filterStatus !== 'all' && item.status !== state.filterStatus) {
        return false;
      }
      if (state.filterSeverity && item.severity !== state.filterSeverity) {
        return false;
      }
      if (state.filterQa === 'modified' && !isItemModified(item)) {
        return false;
      }
      if (state.filterQa === 'override' && !isItemOverride(item)) {
        return false;
      }
      if (state.filterQa === 'no-comment' && !(item.selected && isItemMissingComment(item))) {
        return false;
      }
      if (state.filterQa === 'selected' && !item.selected) {
        return false;
      }
      if (state.searchQuery) {
        var q = state.searchQuery.toLowerCase();
        var haystack = (item.vulnId + ' ' + item.stigId + ' ' + item.ruleId + ' ' + item.title + ' ' + item.description).toLowerCase();
        if (haystack.indexOf(q) === -1) {
          return false;
        }
      }
      return true;
    });
  }

  function getQaCounts() {
    var counts = { modified: 0, override: 0, noComment: 0, selected: 0 };
    for (var i = 0; i < state.items.length; i++) {
      var item = state.items[i];
      if (isItemModified(item)) counts.modified++;
      if (isItemOverride(item)) counts.override++;
      if (item.selected) {
        counts.selected++;
        if (isItemMissingComment(item)) counts.noComment++;
      }
    }
    return counts;
  }

  function getStatusCounts() {
    var counts = { all: 0, Open: 0, NotAFinding: 0, Not_Applicable: 0, Not_Reviewed: 0 };
    for (var i = 0; i < state.items.length; i++) {
      counts.all++;
      var s = state.items[i].status;
      if (counts.hasOwnProperty(s)) {
        counts[s]++;
      }
    }
    return counts;
  }

  function getSelectedCount() {
    var result = { total: 0, byStatus: { NotAFinding: 0, Open: 0, Not_Applicable: 0, Not_Reviewed: 0 } };
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].selected) {
        result.total++;
        var s = state.items[i].status;
        if (result.byStatus.hasOwnProperty(s)) {
          result.byStatus[s]++;
        }
      }
    }
    return result;
  }

  function getFilteredSelectionSummary() {
    var filtered = getFilteredItems();
    var result = {
      total: filtered.length,
      selected: 0,
      allSelected: filtered.length > 0,
      partiallySelected: false
    };

    for (var i = 0; i < filtered.length; i++) {
      if (filtered[i].selected) {
        result.selected++;
      } else {
        result.allSelected = false;
      }
    }

    result.partiallySelected = result.selected > 0 && result.selected < result.total;
    return result;
  }

  function getSelectedItems() {
    return state.items.filter(function (item) {
      return item.selected === true;
    });
  }

  function severityLabel(sev) {
    if (sev === 'high') return 'CAT I';
    if (sev === 'medium') return 'CAT II';
    if (sev === 'low') return 'CAT III';
    return sev;
  }

  function statusLabel(status) {
    if (status === 'NotAFinding') return 'NaF';
    if (status === 'Not_Applicable') return 'N/A';
    if (status === 'Not_Reviewed') return 'NR';
    return status;
  }

  function statusBadgeClass(status) {
    if (status === 'NotAFinding') return 'badge-naf';
    if (status === 'Open') return 'badge-open';
    if (status === 'Not_Applicable') return 'badge-na';
    if (status === 'Not_Reviewed') return 'badge-nr';
    return '';
  }

  window.App = {
    state: state,
    loadData: loadData,
    clearData: clearData,
    mergeReferenceChecklist: mergeReferenceChecklist,
    isItemModified: isItemModified,
    isItemOverride: isItemOverride,
    isItemMissingComment: isItemMissingComment,
    hasUnsavedChanges: hasUnsavedChanges,
    getFilteredItems: getFilteredItems,
    getStatusCounts: getStatusCounts,
    getQaCounts: getQaCounts,
    getSelectedCount: getSelectedCount,
    getFilteredSelectionSummary: getFilteredSelectionSummary,
    getSelectedItems: getSelectedItems,
    severityLabel: severityLabel,
    statusLabel: statusLabel,
    statusBadgeClass: statusBadgeClass,
    stripBom: stripBom,
    normalizeStatus: normalizeStatus,
    normalizeSeverity: normalizeSeverity
  };
})();
