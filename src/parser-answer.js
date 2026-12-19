window.parseAnswerXML = function(xmlString, fileName) {
  var parser = new DOMParser();
  var doc = parser.parseFromString(xmlString, 'application/xml');

  var parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Answer XML parse error: ' + parseError.textContent);
  }

  var root = doc.documentElement;
  if (!root || root.tagName !== 'STIGComments') {
    throw new Error('Not a valid Evaluate-STIG answer file (expected STIGComments root element)');
  }

  function normalizeStatus(raw) {
    var s = (raw || '').toLowerCase().replace(/[\s_-]/g, '');
    if (s === 'nf' || s === 'notafinding' || s === 'pass') return 'NotAFinding';
    if (s === 'nr' || s === 'notreviewed' || s === 'notchecked' || !s) return 'Not_Reviewed';
    if (s === 'na' || s === 'notapplicable') return 'Not_Applicable';
    if (s === 'o' || s === 'open' || s === 'fail') return 'Open';
    return raw;
  }

  function directChildText(parent, tagName) {
    var children = parent.children;
    for (var i = 0; i < children.length; i++) {
      if (children[i].tagName === tagName) {
        return children[i].textContent.trim();
      }
    }
    return '';
  }

  function normalizeOptionalStatus(raw) {
    if (!raw) return '';
    return normalizeStatus(raw);
  }

  function parseAnswerNode(answerEl) {
    return {
      index:             answerEl.getAttribute('Index') || '1',
      expectedStatus:    normalizeOptionalStatus(answerEl.getAttribute('ExpectedStatus') || ''),
      validationCode:    directChildText(answerEl, 'ValidationCode'),
      validTrueStatus:   normalizeOptionalStatus(directChildText(answerEl, 'ValidTrueStatus')),
      validTrueComment:  directChildText(answerEl, 'ValidTrueComment'),
      validFalseStatus:  normalizeOptionalStatus(directChildText(answerEl, 'ValidFalseStatus')),
      validFalseComment: directChildText(answerEl, 'ValidFalseComment')
    };
  }

  var stigName = root.getAttribute('Name') || '';

  var vulnEls = root.querySelectorAll('Vuln');
  var items = [];

  vulnEls.forEach(function(vulnEl) {
    var vulnId = vulnEl.getAttribute('ID') || '';

    var answerKeyEls = [];
    for (var ci = 0; ci < vulnEl.children.length; ci++) {
      if (vulnEl.children[ci].tagName === 'AnswerKey') {
        answerKeyEls.push(vulnEl.children[ci]);
      }
    }

    var primaryKeyName = 'DEFAULT';
    var primaryAnswer = {
      index: '1',
      expectedStatus: '',
      validationCode: '',
      validTrueStatus: '',
      validTrueComment: '',
      validFalseStatus: '',
      validFalseComment: ''
    };
    var extraAnswers = [];
    var extraAnswerKeys = [];

    if (answerKeyEls.length > 0) {
      var firstKey = answerKeyEls[0];
      primaryKeyName = firstKey.getAttribute('Name') || 'DEFAULT';
      var firstKeyAnswers = [];
      for (var ai = 0; ai < firstKey.children.length; ai++) {
        if (firstKey.children[ai].tagName === 'Answer') {
          firstKeyAnswers.push(parseAnswerNode(firstKey.children[ai]));
        }
      }
      if (firstKeyAnswers.length > 0) {
        primaryAnswer = firstKeyAnswers[0];
        extraAnswers = firstKeyAnswers.slice(1);
      }

      for (var ki = 1; ki < answerKeyEls.length; ki++) {
        var extraKeyEl = answerKeyEls[ki];
        var keyAnswers = [];
        for (var eai = 0; eai < extraKeyEl.children.length; eai++) {
          if (extraKeyEl.children[eai].tagName === 'Answer') {
            keyAnswers.push(parseAnswerNode(extraKeyEl.children[eai]));
          }
        }
        extraAnswerKeys.push({
          name: extraKeyEl.getAttribute('Name') || 'DEFAULT',
          answers: keyAnswers
        });
      }
    }

    items.push({
      vulnId:            vulnId,
      ruleId:            '',
      stigId:            '',
      severity:          'medium',
      title:             vulnId,
      description:       '',
      checkText:         '',
      fixText:           '',
      findingDetails:    '',
      expectedStatus:    normalizeStatus(primaryAnswer.expectedStatus),
      status:            normalizeStatus(primaryAnswer.validTrueStatus || primaryAnswer.expectedStatus),
      comment:           primaryAnswer.validTrueComment,
      answerKeyName:     primaryKeyName,
      answerIndex:       primaryAnswer.index,
      validationCode:    primaryAnswer.validationCode,
      validFalseStatus:  primaryAnswer.validFalseStatus,
      validFalseComment: primaryAnswer.validFalseComment,
      extraAnswers:      extraAnswers,
      extraAnswerKeys:   extraAnswerKeys,
      selected:          true
    });
  });

  return {
    stigName:            stigName,
    stigShortName:       stigName,
    stigShortNameSource: stigName ? 'answer-xml' : '',
    releaseInfo:         '',
    sourceFile:          fileName,
    sourceType:          'answer-xml',
    items:               items
  };
};
