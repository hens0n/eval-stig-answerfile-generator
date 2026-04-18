window.parseAnswerXML = function(xmlString, fileName) {
  var parser = new DOMParser();
  var doc = parser.parseFromString(xmlString, 'application/xml');

  var parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Answer XML parse error: ' + parseError.textContent);
  }

  var root = doc.documentElement;
  if (root.tagName !== 'STIGComments') {
    throw new Error('Not a valid Evaluate-STIG answer file (expected STIGComments root element)');
  }

  var stigName = root.getAttribute('Name') || '';

  var vulnEls = root.querySelectorAll('Vuln');
  var items = [];

  vulnEls.forEach(function(vulnEl) {
    var vulnId = vulnEl.getAttribute('ID') || '';

    var answerEl = vulnEl.querySelector('AnswerKey > Answer');
    var expectedStatus = '';
    var overrideStatus = '';
    var comment = '';

    if (answerEl) {
      expectedStatus = answerEl.getAttribute('ExpectedStatus') || '';
      var trueStatusEl = answerEl.querySelector('ValidTrueStatus');
      overrideStatus = trueStatusEl ? trueStatusEl.textContent.trim() : '';
      var commentEl = answerEl.querySelector('ValidTrueComment');
      comment = commentEl ? commentEl.textContent.trim() : '';
    }

    items.push({
      vulnId:         vulnId,
      ruleId:         '',
      stigId:         '',
      severity:       'medium',
      title:          vulnId,
      description:    '',
      checkText:      '',
      fixText:        '',
      expectedStatus: normalizeStatus(expectedStatus),
      status:         normalizeStatus(overrideStatus || expectedStatus),
      comment:        comment,
      selected:       false
    });
  });

  return {
    stigName:      stigName,
    stigShortName: stigName,
    releaseInfo:   '',
    sourceFile:    fileName,
    sourceType:    'answer-xml',
    items:         items
  };
};

function normalizeStatus(raw) {
  if (!raw) return 'Not_Reviewed';
  if (raw === 'NF') return 'NotAFinding';
  if (raw === 'NR') return 'Not_Reviewed';
  if (raw === 'NA') return 'Not_Applicable';
  if (raw === 'O') return 'Open';
  if (raw === 'Not_A_Finding') return 'NotAFinding';
  if (raw === 'not_a_finding') return 'NotAFinding';
  if (raw === 'NotAFinding') return 'NotAFinding';
  if (raw === 'pass') return 'NotAFinding';
  if (raw === 'fail') return 'Open';
  if (raw === 'notchecked') return 'Not_Reviewed';
  if (raw === 'notapplicable') return 'Not_Applicable';
  return raw;
}
