window.parseCKL = function(xmlString, fileName, stigIndex) {
  // Parse XML via browser DOMParser
  const parser = new DOMParser();
  const doc = parser.parseFromString(App.stripBom(xmlString), 'application/xml');

  // Check for parse errors and root element
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('CKL parse error: ' + parseError.textContent);
  }
  if (!doc.documentElement || doc.documentElement.tagName !== 'CHECKLIST') {
    throw new Error('Not a valid CKL file (expected CHECKLIST root element)');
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
    var evalStigShortName = getEvalStigShortName(iStig);
    var stigShortName = evalStigShortName || stigId;
    var stigShortNameSource = evalStigShortName ? 'evaluate-stig' : (stigId ? 'fallback' : '');

    return {
      stigName: stigName,
      stigShortName: stigShortName,
      stigShortNameSource: stigShortNameSource,
      releaseInfo: releaseInfo
    };
  }

  // Extract STIG_DATA attributes from a VULN element into a map
  function extractStigDataMap(vuln) {
    const map = Object.create(null);
    const stigDataEls = vuln.querySelectorAll('STIG_DATA');
    stigDataEls.forEach(function(sd) {
      const attr = childText(sd, 'VULN_ATTRIBUTE');
      const data = childText(sd, 'ATTRIBUTE_DATA');
      if (attr && (data || !(attr in map))) {
        map[attr] = data;
      }
    });
    return map;
  }

  const iStigs = doc.querySelectorAll('iSTIG');
  if (!iStigs.length) {
    throw new Error('CKL file contains no iSTIG entries');
  }

  const stigList = [];
  for (let i = 0; i < iStigs.length; i++) {
    const info = getStigInfo(iStigs[i]);
    stigList.push({
      index: i,
      name: info.stigName || info.stigShortName || ('STIG #' + (i + 1)),
      shortName: info.stigShortName,
      shortNameSource: info.stigShortNameSource,
      releaseInfo: info.releaseInfo,
      ruleCount: iStigs[i].querySelectorAll('VULN').length
    });
  }

  const parseAll = stigIndex === 'all';
  const activeStigIndex = (!parseAll && typeof stigIndex === 'number' && stigIndex >= 0 && stigIndex < iStigs.length)
    ? stigIndex
    : 0;

  // Parse only the selected iSTIG so rules from other STIGs are not mixed under one ShortName.
  // When stigIndex === 'all' (used for reference checklist enrichment), collect rules from every iSTIG in one pass.
  const topInfo = stigList[activeStigIndex];
  const skippedStigNames = [];
  if (!parseAll) {
    for (let i = 0; i < stigList.length; i++) {
      if (i !== activeStigIndex) {
        skippedStigNames.push(stigList[i].name);
      }
    }
  }

  function extractVulnItems(iStig) {
    const result = [];
    const vulnEls = iStig.querySelectorAll('VULN');
    vulnEls.forEach(function(vuln) {
      const sd = extractStigDataMap(vuln);

      const rawStatus = childText(vuln, 'STATUS');
      const rawSeverity = sd['Severity'] || '';

      result.push({
        vulnId:         sd['Vuln_Num']      || '',
        ruleId:         sd['Rule_ID']       || '',
        stigId:         sd['STIG_ID']       || sd['Rule_Ver'] || '',
        severity:       App.normalizeSeverity(rawSeverity),
        title:          sd['Rule_Title']    || '',
        description:    sd['Vuln_Discuss']  || '',
        checkText:      sd['Check_Content'] || '',
        fixText:        sd['Fix_Text']      || '',
        findingDetails: childText(vuln, 'FINDING_DETAILS'),
        status:         App.normalizeStatus(rawStatus),
        comment:        childText(vuln, 'COMMENTS'),
        selected:       false
      });
    });
    return result;
  }

  let items = [];
  if (parseAll) {
    for (let i = 0; i < iStigs.length; i++) {
      items = items.concat(extractVulnItems(iStigs[i]));
    }
  } else {
    items = extractVulnItems(iStigs[activeStigIndex]);
  }

  return {
    stigName:            topInfo.name,
    stigShortName:       topInfo.shortName,
    stigShortNameSource: topInfo.shortNameSource,
    releaseInfo:         topInfo.releaseInfo,
    stigList:            stigList,
    activeStigIndex:     activeStigIndex,
    skippedStigNames:    skippedStigNames,
    sourceFile:          fileName,
    sourceType:          'ckl',
    items:               items
  };
};
