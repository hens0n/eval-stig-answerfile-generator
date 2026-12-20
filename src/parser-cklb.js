window.parseCKLB = function(jsonString, fileName, stigIndex) {
  // 1. Strip UTF-8 BOM and parse JSON, rethrow parse errors with context
  var data;
  try {
    data = JSON.parse(App.stripBom(jsonString));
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
    var entry = data.stigs[i];
    if (!entry || typeof entry !== 'object') {
      throw new Error('CKLB contains an invalid STIG entry at index ' + i);
    }
    var entryShortName = '';
    var entryShortNameSource = '';
    var entryEvalStig = entry['evaluate-stig'];
    if (entryEvalStig && entryEvalStig.module && typeof entryEvalStig.module.name === 'string') {
      var entryMatch = entryEvalStig.module.name.match(/^Scan-(.+?)_Checks$/);
      if (entryMatch) {
        entryShortName = entryMatch[1];
        entryShortNameSource = 'evaluate-stig';
      }
    }
    if (!entryShortName && typeof entry.stig_id === 'string' && entry.stig_id) {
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

  var parseAll = stigIndex === 'all';
  var activeStigIndex = (!parseAll && typeof stigIndex === 'number' && stigIndex >= 0 && stigIndex < data.stigs.length)
    ? stigIndex
    : 0;
  var activeMeta = stigList[activeStigIndex];
  var skippedStigNames = [];
  if (!parseAll) {
    for (var si = 0; si < stigList.length; si++) {
      if (si !== activeStigIndex) {
        skippedStigNames.push(stigList[si].name);
      }
    }
  }

  // 4. Extract stigName, stigShortName, and releaseInfo
  var stigName = activeMeta.name;
  var releaseInfo = activeMeta.releaseInfo;
  var stigShortName = activeMeta.shortName;
  var stigShortNameSource = activeMeta.shortNameSource;

  // 5. Extract and normalize rules for one STIG entry
  function extractRules(stigEntry, entryIndex) {
    if (stigEntry.rules === undefined || stigEntry.rules === null) {
      return [];
    }
    if (!Array.isArray(stigEntry.rules)) {
      throw new Error('CKLB STIG entry at index ' + entryIndex + ' has invalid rules (expected array)');
    }
    return stigEntry.rules.map(function(rule, ruleIndex) {
      if (!rule || typeof rule !== 'object') {
        throw new Error('CKLB rule at index ' + ruleIndex + ' in STIG #' + (entryIndex + 1) + ' is invalid');
      }
      return {
        vulnId:         rule.group_id    || rule.vuln_num         || '',
        ruleId:         rule.rule_id                              || '',
        stigId:         rule.stig_id || rule.rule_version || rule.group_id_src || '',
        severity:       App.normalizeSeverity(rule.severity),
        title:          rule.rule_title                           || '',
        description:    rule.vuln_discuss || rule.discussion      || '',
        checkText:      rule.check_content                        || '',
        fixText:        rule.fix_text                             || '',
        findingDetails: rule.finding_details                      || '',
        status:         App.normalizeStatus(rule.status),
        comment:        rule.comments                             || '',
        selected:       false
      };
    });
  }

  // 6. Build items array (single selected STIG, or all STIGs when stigIndex === 'all')
  var items = [];
  if (parseAll) {
    for (var ai = 0; ai < data.stigs.length; ai++) {
      items = items.concat(extractRules(data.stigs[ai], ai));
    }
  } else {
    items = extractRules(data.stigs[activeStigIndex], activeStigIndex);
  }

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
