window.parseCKL = function(xmlString, fileName) {
  // Parse XML via browser DOMParser
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');

  // Check for parse errors
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('CKL parse error: ' + parseError.textContent);
  }

  // Helper: get text content of a child element by tag name
  function childText(parent, tagName) {
    const el = parent.querySelector(tagName);
    return el ? el.textContent.trim() : '';
  }

  // Extract Evaluate-STIG ShortName from the XML comment inside iSTIG
  // Comment format: <!--<Evaluate-STIG>...<module><name>Scan-ShortName_Checks</name>...-->
  function getEvalStigShortName(iStig) {
    var nodes = iStig.childNodes;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].nodeType === 8) { // Comment node
        var text = nodes[i].nodeValue.trim();
        if (text.indexOf('<Evaluate-STIG>') === 0) {
          var match = text.match(/<name>Scan-(.+?)_Checks<\/name>/);
          if (match) return match[1];
        }
      }
    }
    return '';
  }

  // Extract STIG_INFO metadata from SI_DATA elements
  function getStigInfo(iStig) {
    const stigInfo = iStig.querySelector('STIG_INFO');
    let stigName = '';
    let stigId = '';
    let releaseInfo = '';

    if (stigInfo) {
      const siDataEls = stigInfo.querySelectorAll('SI_DATA');
      siDataEls.forEach(function(siData) {
        const sidName = childText(siData, 'SID_NAME');
        const sidData = childText(siData, 'SID_DATA');
        if (sidName === 'title') {
          stigName = sidData;
        } else if (sidName === 'stigid') {
          stigId = sidData;
        } else if (sidName === 'releaseinfo') {
          releaseInfo = sidData;
        }
      });
    }

    // Prefer Evaluate-STIG module name, fall back to stigid
    var stigShortName = getEvalStigShortName(iStig) || stigId;

    return { stigName: stigName, stigShortName: stigShortName, releaseInfo: releaseInfo };
  }

  // Normalize status values
  function normalizeStatus(raw) {
    if (!raw) return 'Not_Reviewed';
    // Normalize alternate spelling
    if (raw === 'Not_A_Finding') return 'NotAFinding';
    return raw;
  }

  // Normalize severity values
  function normalizeSeverity(raw) {
    if (!raw) return 'medium';
    const lower = raw.toLowerCase().trim();
    if (lower === 'high' || lower === 'cat i' || lower === 'cat 1') return 'high';
    if (lower === 'low' || lower === 'cat iii' || lower === 'cat 3') return 'low';
    return 'medium';
  }

  // Extract STIG_DATA attributes from a VULN element into a map
  function extractStigDataMap(vuln) {
    const map = {};
    const stigDataEls = vuln.querySelectorAll('STIG_DATA');
    stigDataEls.forEach(function(sd) {
      const attr = childText(sd, 'VULN_ATTRIBUTE');
      const data = childText(sd, 'ATTRIBUTE_DATA');
      if (attr) {
        map[attr] = data;
      }
    });
    return map;
  }

  const items = [];

  // Iterate over each iSTIG block
  const iStigs = doc.querySelectorAll('iSTIG');
  iStigs.forEach(function(iStig) {
    const { stigName, stigShortName, releaseInfo } = getStigInfo(iStig);

    const vulnEls = iStig.querySelectorAll('VULN');
    vulnEls.forEach(function(vuln) {
      const sd = extractStigDataMap(vuln);

      const rawStatus = childText(vuln, 'STATUS');
      const rawSeverity = sd['Severity'] || '';

      items.push({
        vulnId:      sd['Vuln_Num']      || '',
        ruleId:      sd['Rule_ID']       || '',
        stigId:      sd['STIG_ID']       || '',
        severity:    normalizeSeverity(rawSeverity),
        title:       sd['Rule_Title']    || '',
        description: sd['Vuln_Discuss']  || '',
        checkText:   sd['Check_Content'] || '',
        fixText:     sd['Fix_Text']      || '',
        findingDetails: childText(vuln, 'FINDING_DETAILS'),
        status:      normalizeStatus(rawStatus),
        comment:     childText(vuln, 'COMMENTS'),
        selected:    false
      });
    });
  });

  // Derive top-level stigName / releaseInfo from the first iSTIG if multiple exist
  let topStigName = '';
  let topStigShortName = '';
  let topReleaseInfo = '';
  const firstIStig = doc.querySelector('iSTIG');
  if (firstIStig) {
    const info = getStigInfo(firstIStig);
    topStigName = info.stigName;
    topStigShortName = info.stigShortName;
    topReleaseInfo = info.releaseInfo;
  }

  return {
    stigName:      topStigName,
    stigShortName: topStigShortName,
    releaseInfo:   topReleaseInfo,
    sourceFile:    fileName,
    sourceType:    'ckl',
    items:         items
  };
};
