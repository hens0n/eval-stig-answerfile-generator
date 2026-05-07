window.parseCKLB = function(jsonString, fileName) {
  // 1. Parse JSON, rethrow parse errors with context
  var data;
  try {
    data = JSON.parse(jsonString);
  } catch (e) {
    throw new Error('CKLB parse error: ' + e.message);
  }

  // 2. Validate stigs array exists and is non-empty
  if (!data.stigs || !Array.isArray(data.stigs) || data.stigs.length === 0) {
    throw new Error('CKLB file contains no STIG entries');
  }

  // 3. Use the first STIG entry
  var stig = data.stigs[0];

  // 4. Extract stigName, stigShortName, and releaseInfo
  var stigName = stig.display_name || stig.stig_name || '';
  var releaseInfo = stig.release_info || '';

  // Extract ShortName from Evaluate-STIG module name (Scan-ShortName_Checks),
  // fall back to stig_id
  var stigShortName = '';
  var evalStig = stig['evaluate-stig'];
  if (evalStig && evalStig.module && evalStig.module.name) {
    var moduleMatch = evalStig.module.name.match(/^Scan-(.+?)_Checks$/);
    if (moduleMatch) stigShortName = moduleMatch[1];
  }
  if (!stigShortName) {
    stigShortName = stig.stig_id || '';
  }

  // 5. Normalize status
  function normalizeStatus(raw) {
    // Strip underscores, spaces, and hyphens then compare lowercase
    var s = (raw || '').toLowerCase().replace(/[\s_-]/g, '');
    if (s === 'notafinding') return 'NotAFinding';
    if (s === 'open') return 'Open';
    if (s === 'notapplicable') return 'Not_Applicable';
    return 'Not_Reviewed';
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
      stigId:      rule.stig_id     || rule.group_id_src     || '',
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
    stigName:      stigName,
    stigShortName: stigShortName,
    releaseInfo:   releaseInfo,
    sourceFile:    fileName,
    sourceType:    'cklb',
    items:         items
  };
};
