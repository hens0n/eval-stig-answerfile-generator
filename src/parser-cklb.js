window.parseCKLB = function(jsonString, fileName, stigIndex) {
  // 1. Parse JSON, rethrow parse errors with context
  var data;
  try {
    data = JSON.parse(jsonString);
  } catch (e) {
    throw new Error('CKLB parse error: ' + e.message);
  }

  // 2. Validate root object and stigs array
  if (!data || typeof data !== 'object' || !Array.isArray(data.stigs) || data.stigs.length === 0) {
    throw new Error('CKLB file contains no STIG entries');
  }

  // 3. Build STIG metadata list and select the requested entry
  var stigList = [];
  for (var i = 0; i < data.stigs.length; i++) {
    var entry = data.stigs[i] || {};
    var entryShortName = '';
    var entryShortNameSource = '';
    var entryEvalStig = entry['evaluate-stig'];
    if (entryEvalStig && entryEvalStig.module && entryEvalStig.module.name) {
      var entryMatch = entryEvalStig.module.name.match(/^Scan-(.+?)_Checks$/);
      if (entryMatch) {
        entryShortName = entryMatch[1];
        entryShortNameSource = 'evaluate-stig';
      }
    }
    if (!entryShortName && entry.stig_id) {
      entryShortName = entry.stig_id;
      entryShortNameSource = 'fallback';
    }
    stigList.push({
      index: i,
      name: entry.display_name || entry.stig_name || entry.stig_id || ('STIG #' + (i + 1)),
      shortName: entryShortName,
      shortNameSource: entryShortNameSource,
      releaseInfo: entry.release_info || '',
      ruleCount: Array.isArray(entry.rules) ? entry.rules.length : 0
    });
  }

  var activeStigIndex = (typeof stigIndex === 'number' && stigIndex >= 0 && stigIndex < data.stigs.length)
    ? stigIndex
    : 0;
  var stig = data.stigs[activeStigIndex];
  var activeMeta = stigList[activeStigIndex];
  var skippedStigNames = [];
  for (var si = 0; si < stigList.length; si++) {
    if (si !== activeStigIndex) {
      skippedStigNames.push(stigList[si].name);
    }
  }

  // 4. Extract stigName, stigShortName, and releaseInfo
  var stigName = activeMeta.name;
  var releaseInfo = activeMeta.releaseInfo;
  var stigShortName = activeMeta.shortName;
  var stigShortNameSource = activeMeta.shortNameSource;

  // 5. Normalize status
  function normalizeStatus(raw) {
    // Strip underscores, spaces, and hyphens then compare lowercase
    var s = (raw || '').toLowerCase().replace(/[\s_-]/g, '');
    if (s === 'notafinding' || s === 'nf' || s === 'pass') return 'NotAFinding';
    if (s === 'open' || s === 'o' || s === 'fail') return 'Open';
    if (s === 'notapplicable' || s === 'na') return 'Not_Applicable';
    if (s === 'notreviewed' || s === 'nr' || s === 'notchecked' || !s) return 'Not_Reviewed';
    return raw;
  }

  // Normalize severity
  function normalizeSeverity(raw) {
    var s = (raw || '').toLowerCase().replace(/[\s_]/g, '');
    if (s === 'high' || s === 'cati' || s === 'cat1') return 'high';
    if (s === 'low' || s === 'catiii' || s === 'cat3') return 'low';
    return 'medium';
  }

  // 6 & 7. Iterate rules and build items array
  var rules = stig.rules || [];
  var items = rules.map(function(rule) {
    return {
      vulnId:      rule.group_id    || rule.vuln_num         || '',
      ruleId:      rule.rule_id                               || '',
      stigId:         rule.stig_id || rule.rule_version || rule.group_id_src || '',
      severity:    normalizeSeverity(rule.severity),
      title:       rule.rule_title                            || '',
      description: rule.vuln_discuss || rule.discussion       || '',
      checkText:   rule.check_content                         || '',
      fixText:     rule.fix_text                              || '',
      findingDetails: rule.finding_details                    || '',
      status:      normalizeStatus(rule.status),
      comment:     rule.comments                              || '',
      selected:    false
    };
  });

  return {
    stigName:            stigName,
    stigShortName:       stigShortName,
    stigShortNameSource: stigShortNameSource,
    releaseInfo:         releaseInfo,
    stigList:            stigList,
    activeStigIndex:     activeStigIndex,
    skippedStigNames:    skippedStigNames,
    sourceFile:          fileName,
    sourceType:          'cklb',
    items:               items
  };
};
