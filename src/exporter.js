/**
 * Generate a Windows-safe export filename from the loaded source file.
 */
window.getExportFileName = function () {
  var sourceFileName = App.state.sourceFile || 'export';
  var baseName = sourceFileName.replace(/\.[^.]+$/, '');
  baseName = baseName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/[\s.]+$/, '') || 'export';
  baseName = baseName.replace(/_AnswerFile$/i, '') || 'export';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(baseName)) {
    baseName = '_' + baseName;
  }
  return baseName + '_AnswerFile.xml';
};

/**
 * Generate the answer XML string from selected items.
 * Output conforms to Schema_AnswerFile.xsd (STIGComments root element).
 * Returns the XML string, or null if no items selected.
 */
window.generateAnswerXML = function () {
  var items = App.getSelectedItems();

  if (!items.length) {
    return null;
  }

  function escapeXml(str) {
    if (!str) return '';
    return String(str)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // Convert internal status values to EvalSTIG shorthand
  function toShortStatus(status) {
    if (status === 'NotAFinding') return 'NF';
    if (status === 'Open') return 'O';
    if (status === 'Not_Applicable') return 'NA';
    if (status === 'Not_Reviewed') return 'NR';
    return status;
  }

  function pushAnswerLines(target, answer) {
    var index = escapeXml(answer.index || '1');
    var expected = escapeXml(toShortStatus(answer.expectedStatus));
    var validationCode = escapeXml(answer.validationCode);
    var trueStatus = escapeXml(toShortStatus(answer.validTrueStatus));
    var trueComment = escapeXml(answer.validTrueComment);
    var falseStatus = escapeXml(toShortStatus(answer.validFalseStatus));
    var falseComment = escapeXml(answer.validFalseComment);

    target.push('      <Answer Index="' + index + '" ExpectedStatus="' + expected + '">');
    target.push('        <ValidationCode>' + validationCode + '</ValidationCode>');
    target.push('        <ValidTrueStatus>' + trueStatus + '</ValidTrueStatus>');
    target.push('        <ValidTrueComment>' + trueComment + '</ValidTrueComment>');
    target.push('        <ValidFalseStatus>' + falseStatus + '</ValidFalseStatus>');
    target.push('        <ValidFalseComment>' + falseComment + '</ValidFalseComment>');
    target.push('      </Answer>');
  }

  var shortName = escapeXml((App.state.stigShortName || '').trim());

  var lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<STIGComments Name="' + shortName + '">');

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var vulnId = escapeXml(item.vulnId);
    var answerKeyName = escapeXml(item.answerKeyName || 'DEFAULT');

    lines.push('  <Vuln ID="' + vulnId + '">');
    lines.push('    <AnswerKey Name="' + answerKeyName + '">');
    pushAnswerLines(lines, {
      index: item.answerIndex || '1',
      expectedStatus: item.expectedStatus,
      validationCode: item.validationCode || '',
      validTrueStatus: item.status,
      validTrueComment: item.comment,
      validFalseStatus: item.validFalseStatus || '',
      validFalseComment: item.validFalseComment || ''
    });

    if (Array.isArray(item.extraAnswers)) {
      for (var ea = 0; ea < item.extraAnswers.length; ea++) {
        pushAnswerLines(lines, item.extraAnswers[ea]);
      }
    }
    lines.push('    </AnswerKey>');

    if (Array.isArray(item.extraAnswerKeys)) {
      for (var ek = 0; ek < item.extraAnswerKeys.length; ek++) {
        var extraKey = item.extraAnswerKeys[ek];
        lines.push('    <AnswerKey Name="' + escapeXml(extraKey.name || 'DEFAULT') + '">');
        if (Array.isArray(extraKey.answers)) {
          for (var eka = 0; eka < extraKey.answers.length; eka++) {
            pushAnswerLines(lines, extraKey.answers[eka]);
          }
        }
        lines.push('    </AnswerKey>');
      }
    }
    lines.push('  </Vuln>');
  }

  lines.push('</STIGComments>');

  var xmlString = lines.join('\n');

  if (typeof DOMParser !== 'undefined') {
    var parser = new DOMParser();
    var checkDoc = parser.parseFromString(xmlString, 'application/xml');
    var parseError = checkDoc.querySelector('parsererror');
    if (parseError) {
      throw new Error('Generated XML failed validation: ' + parseError.textContent);
    }
  }

  return xmlString;
};

/**
 * Generate and trigger browser download of the answer XML.
 */
window.exportAnswerXML = function () {
  var xmlString = window.generateAnswerXML();
  if (!xmlString) {
    return null;
  }

  var blob = new Blob([xmlString], { type: 'application/xml;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var fileName = window.getExportFileName();

  var a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);

  return fileName;
};
