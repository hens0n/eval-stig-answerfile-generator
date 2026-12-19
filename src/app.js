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
    skippedStigNames: [],
    items: [],
    activeItemIndex: -1,
    filterStatus: 'all',
    filterSeverity: null,
    searchQuery: ''
  };

  function loadData(parsed) {
    state.stigName = parsed.stigName || '';
    state.stigShortName = parsed.stigShortName || '';
    state.originalStigShortName = state.stigShortName;
    state.stigShortNameSource = parsed.stigShortNameSource || '';
    state.releaseInfo = parsed.releaseInfo || '';
    state.sourceFile = parsed.sourceFile || '';
    state.sourceType = parsed.sourceType || '';
    state.skippedStigNames = Array.isArray(parsed.skippedStigNames) ? parsed.skippedStigNames.slice() : [];
    state.items = (parsed.items || []).map(function (item, i) {
      var expectedStatus = item.expectedStatus || item.status || 'Not_Reviewed';
      var status = item.status || 'Not_Reviewed';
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
    state.skippedStigNames = [];
    state.items = [];
    state.activeItemIndex = -1;
    state.filterStatus = 'all';
    state.filterSeverity = null;
    state.searchQuery = '';
  }

  function hasUnsavedChanges() {
    if (state.stigShortName !== state.originalStigShortName) {
      return true;
    }
    for (var i = 0; i < state.items.length; i++) {
      var item = state.items[i];
      if (item.status !== item.originalStatus
          || item.expectedStatus !== item.originalExpectedStatus
          || item.comment !== item.originalComment) {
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
    hasUnsavedChanges: hasUnsavedChanges,
    getFilteredItems: getFilteredItems,
    getStatusCounts: getStatusCounts,
    getSelectedCount: getSelectedCount,
    getFilteredSelectionSummary: getFilteredSelectionSummary,
    getSelectedItems: getSelectedItems,
    severityLabel: severityLabel,
    statusLabel: statusLabel,
    statusBadgeClass: statusBadgeClass
  };
})();
