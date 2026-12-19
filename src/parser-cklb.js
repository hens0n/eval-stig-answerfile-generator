window.parseCKLB = function(jsonString, fileName) {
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

  // 3. Use the first STIG entry and record any additional STIGs that were skipped
  var stig = data.stigs[0];
  var skippedStigNames = [];
  for (var i = 1; i < data.stigs.length; i++) {
    var other = data.stigs[i];
    skippedStigNames.push((other && (other.display_name || other.stig_name || other.stig_id)) || ('STIG #' + (i + 1)));
  }

  // 4. Extract stigName, stigShortName, and releaseInfo
  var stigName = stig.display_name || stig.stig_name || '';
  var releaseInfo = stig.release_info || '';

  // Extract ShortName from Evaluate-STIG module name (Scan-ShortName_Checks),
  // fall back to stig_id
  var stigShortName = '';
  var stigShortNameSource = '';
  var evalStig = stig['evaluate-stig'];
  if (evalStig && evalStig.module && evalStig.module.name) {
    var moduleMatch = evalStig.module.name.match(/^Scan-(.+?)_Checks$/);
    if (moduleMatch) {
      stigShortName = moduleMatch[1];
      stigShortNameSource = 'evaluate-stig';
    }
  }
  if (!stigShortName && stig.stig_id) {
    stigShortName = stig.stig_id;
    stigShortNameSource = 'fallback';
  }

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
    skippedStigNames:    skippedStigNames,
    sourceFile:          fileName,
    sourceType:          'cklb',
    items:               items
  };
};
