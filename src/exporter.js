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

  var shortName = escapeXml(App.state.stigShortName || App.state.stigName);

  var lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<STIGComments Name="' + shortName + '">');

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var vulnId = escapeXml(item.vulnId);
    var expectedStatus = toShortStatus(item.expectedStatus);
    var overrideStatus = toShortStatus(item.status);
    var comment = escapeXml(item.comment);

    lines.push('  <Vuln ID="' + vulnId + '">');
    lines.push('    <AnswerKey Name="DEFAULT">');
    lines.push('      <Answer Index="1" ExpectedStatus="' + expectedStatus + '">');
    lines.push('        <ValidationCode></ValidationCode>');
    lines.push('        <ValidTrueStatus>' + overrideStatus + '</ValidTrueStatus>');
    lines.push('        <ValidTrueComment>' + comment + '</ValidTrueComment>');
    lines.push('        <ValidFalseStatus></ValidFalseStatus>');
    lines.push('        <ValidFalseComment></ValidFalseComment>');
    lines.push('      </Answer>');
    lines.push('    </AnswerKey>');
    lines.push('  </Vuln>');
  }

  lines.push('</STIGComments>');

  return lines.join('\n');
};

/**
 * Generate and trigger browser download of the answer XML.
 */
window.exportAnswerXML = function () {
  var xmlString = window.generateAnswerXML();
  if (!xmlString) {
    alert('No items selected for export.');
    return;
  }

  var blob = new Blob([xmlString], { type: 'application/xml' });
  var url = URL.createObjectURL(blob);

  var sourceFileName = App.state.sourceFile || 'export';
  var baseName = sourceFileName.replace(/\.[^.]+$/, '');
  var fileName = baseName + '_AnswerFile.xml';

  var a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
