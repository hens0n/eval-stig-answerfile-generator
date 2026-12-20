#!/usr/bin/env node
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rootDir = path.resolve(__dirname, '..');

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function makeElement(tagName, attrs) {
  return {
    nodeType: 1,
    tagName,
    attrs: attrs || {},
    children: [],
    childNodes: [],
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
    },
    get textContent() {
      return this.childNodes
        .map((n) => (n.nodeType === 3 ? n.nodeValue : n.nodeType === 1 ? n.textContent : ''))
        .join('');
    },
    querySelectorAll(selector) {
      const parts = selector.split('>').map((p) => p.trim());
      const results = [];
      (function walk(node) {
        for (const ch of node.children) {
          if (parts.length === 1 && ch.tagName === parts[0]) {
            results.push(ch);
          } else if (parts.length === 2 && ch.tagName === parts[0]) {
            for (const gc of ch.children) {
              if (gc.tagName === parts[1]) {
                results.push(gc);
              }
            }
          }
          walk(ch);
        }
      })(this);
      return results;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  };
}

class MiniDOMParser {
  parseFromString(xml) {
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(xml)) {
      const errDoc = makeElement('#doc');
      const err = makeElement('parsererror');
      err.childNodes.push({ nodeType: 3, nodeValue: 'Illegal XML control character' });
      errDoc.children.push(err);
      return errDoc;
    }
    const root = makeElement('#doc');
    const stack = [root];
    const tokenRe = /<\?[\s\S]*?\?>|<!--([\s\S]*?)-->|<\/([A-Za-z0-9_:-]+)\s*>|<([A-Za-z0-9_:-]+)([^>]*?)(\/?)>|([^<]+)/g;
    let m;
    while ((m = tokenRe.exec(xml))) {
      const parent = stack[stack.length - 1];
      if (m[0].startsWith('<?')) continue;
      if (m[1] !== undefined) {
        parent.childNodes.push({ nodeType: 8, nodeValue: m[1] });
      } else if (m[2] !== undefined) {
        if (stack.length <= 1 || stack[stack.length - 1].tagName !== m[2]) {
          const errDoc = makeElement('#doc');
          const err = makeElement('parsererror');
          err.childNodes.push({ nodeType: 3, nodeValue: 'Mismatched closing tag ' + m[2] });
          errDoc.children.push(err);
          return errDoc;
        }
        stack.pop();
      } else if (m[3] !== undefined) {
        const attrs = {};
        const attrRe = /([A-Za-z0-9_:-]+)="([^"]*)"/g;
        let am;
        while ((am = attrRe.exec(m[4]))) {
          attrs[am[1]] = decodeEntities(am[2]);
        }
        const el = makeElement(m[3], attrs);
        parent.children.push(el);
        parent.childNodes.push(el);
        if (!m[5]) stack.push(el);
      } else if (m[6] !== undefined) {
        parent.childNodes.push({ nodeType: 3, nodeValue: decodeEntities(m[6]) });
      }
    }
    if (stack.length !== 1) {
      const errDoc = makeElement('#doc');
      const err = makeElement('parsererror');
      err.childNodes.push({ nodeType: 3, nodeValue: 'Unclosed XML tag' });
      errDoc.children.push(err);
      return errDoc;
    }
    root.documentElement = root.children[0] || null;
    return root;
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

function runSuite() {
  const sandbox = { window: {}, DOMParser: MiniDOMParser, console, setTimeout, clearTimeout };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const file of ['src/app.js', 'src/parser-ckl.js', 'src/parser-cklb.js', 'src/parser-answer.js', 'src/exporter.js']) {
    vm.runInContext(read(file), sandbox, { filename: file });
  }

  // 1. No global normalizeStatus leak
  assert.strictEqual(sandbox.normalizeStatus, undefined, 'normalizeStatus must not leak to window');

  // 2. CKL real sample: Rule_Ver fallback & ShortName source
  const ckl = sandbox.parseCKL(read('test-files/windows-server-2022.ckl'), 'windows-server-2022.ckl');
  assert.strictEqual(ckl.items.length, 11);
  assert.strictEqual(ckl.items[0].stigId, 'WN22-00-000010');
  assert.strictEqual(ckl.stigShortName, 'MS_Windows_Server_2022_STIG');
  assert.strictEqual(ckl.stigShortNameSource, 'fallback');
  assert.strictEqual(ckl.stigList.length, 1);
  assert.strictEqual(ckl.activeStigIndex, 0);
  assert.deepStrictEqual(Array.from(ckl.skippedStigNames), []);

  // 3. CKL validation errors
  assert.throws(() => sandbox.parseCKL('<STIGComments Name="X"></STIGComments>', 'bad.ckl'), /CHECKLIST/);
  assert.throws(() => sandbox.parseCKL('<CHECKLIST><STIGS></STIGS></CHECKLIST>', 'empty.ckl'), /no iSTIG/);

  // 4. Multi-iSTIG CKL selection via stigIndex
  const multiCkl = `<?xml version="1.0" encoding="UTF-8"?><CHECKLIST><STIGS>
    <iSTIG><!--<Evaluate-STIG><module><name>Scan-FirstSTIG_Checks</name></module></Evaluate-STIG>-->
      <STIG_INFO><SI_DATA><SID_NAME>title</SID_NAME><SID_DATA>First STIG</SID_DATA></SI_DATA></STIG_INFO>
      <VULN><STIG_DATA><VULN_ATTRIBUTE>Vuln_Num</VULN_ATTRIBUTE><ATTRIBUTE_DATA>V-1</ATTRIBUTE_DATA></STIG_DATA><STIG_DATA><VULN_ATTRIBUTE>Rule_Ver</VULN_ATTRIBUTE><ATTRIBUTE_DATA>R-1</ATTRIBUTE_DATA></STIG_DATA><STATUS>not_a_finding</STATUS></VULN>
    </iSTIG>
    <iSTIG>
      <STIG_INFO><SI_DATA><SID_NAME>title</SID_NAME><SID_DATA>Second STIG</SID_DATA></SI_DATA></STIG_INFO>
      <VULN><STIG_DATA><VULN_ATTRIBUTE>Vuln_Num</VULN_ATTRIBUTE><ATTRIBUTE_DATA>V-2</ATTRIBUTE_DATA></STIG_DATA><STATUS>OPEN</STATUS></VULN>
    </iSTIG></STIGS></CHECKLIST>`;
  const mCkl0 = sandbox.parseCKL(multiCkl, 'multi.ckl', 0);
  assert.strictEqual(mCkl0.stigList.length, 2);
  assert.strictEqual(mCkl0.activeStigIndex, 0);
  assert.strictEqual(mCkl0.items.length, 1);
  assert.strictEqual(mCkl0.items[0].vulnId, 'V-1');
  assert.strictEqual(mCkl0.items[0].status, 'NotAFinding');
  assert.strictEqual(mCkl0.stigShortNameSource, 'evaluate-stig');
  assert.deepStrictEqual(Array.from(mCkl0.skippedStigNames), ['Second STIG']);
  const mCkl1 = sandbox.parseCKL(multiCkl, 'multi.ckl', 1);
  assert.strictEqual(mCkl1.activeStigIndex, 1);
  assert.strictEqual(mCkl1.items.length, 1);
  assert.strictEqual(mCkl1.items[0].vulnId, 'V-2');
  assert.strictEqual(mCkl1.items[0].status, 'Open');
  assert.deepStrictEqual(Array.from(mCkl1.skippedStigNames), ['First STIG']);

  // 5. CKLB sample, null guard, and multi-STIG selection via stigIndex
  const cklb = sandbox.parseCKLB(read('test-files/cisco-ndm.cklb'), 'cisco-ndm.cklb');
  assert.strictEqual(cklb.items.length, 7);
  assert.strictEqual(cklb.stigShortNameSource, 'fallback');
  assert.strictEqual(cklb.stigList.length, 1);
  assert.throws(() => sandbox.parseCKLB('null', 'null.cklb'), /no STIG entries/);
  const multiCklbJson = JSON.stringify({
    stigs: [
      { display_name: 'One', stig_id: 'OneSTIG', 'evaluate-stig': { module: { name: 'Scan-OneReal_Checks' } }, rules: [{ group_id: 'V-10', rule_version: 'RV-10', severity: 'high', status: 'nf' }] },
      { display_name: 'Two', stig_id: 'TwoSTIG', rules: [{ group_id: 'V-20', rule_title: 'Second rule', status: 'o' }] }
    ]
  });
  const mCklb0 = sandbox.parseCKLB(multiCklbJson, 'multi.cklb', 0);
  assert.strictEqual(mCklb0.stigShortName, 'OneReal');
  assert.strictEqual(mCklb0.stigShortNameSource, 'evaluate-stig');
  assert.strictEqual(mCklb0.items[0].stigId, 'RV-10');
  assert.strictEqual(mCklb0.items[0].status, 'NotAFinding');
  assert.deepStrictEqual(Array.from(mCklb0.skippedStigNames), ['Two']);
  const mCklb1 = sandbox.parseCKLB(multiCklbJson, 'multi.cklb', 1);
  assert.strictEqual(mCklb1.stigName, 'Two');
  assert.strictEqual(mCklb1.items[0].vulnId, 'V-20');
  assert.strictEqual(mCklb1.items[0].status, 'Open');

  // 6. Answer XML import defaults + reference checklist enrichment
  const ans = sandbox.parseAnswerXML(read('test-files/sample-answers.xml'), 'sample-answers.xml');
  assert.strictEqual(ans.items.length, 5);
  assert(ans.items.every((i) => i.selected === true));
  assert.strictEqual(ans.stigShortNameSource, 'answer-xml');
  sandbox.App.loadData(ans);
  const mergeResult = sandbox.App.mergeReferenceChecklist([
    { vulnId: 'v-220697', ruleId: 'SV-220697_rule', stigId: 'WN10-00-000010', severity: 'high', title: 'DoD PKI', checkText: 'Check PKI', fixText: 'Install PKI', findingDetails: 'Found CA' }
  ], 'win10.ckl');
  assert.strictEqual(mergeResult.matched, 1);
  assert.strictEqual(mergeResult.total, 5);
  assert.strictEqual(sandbox.App.state.referenceFile, 'win10.ckl');
  assert.strictEqual(sandbox.App.state.items[0].title, 'DoD PKI');
  assert.strictEqual(sandbox.App.state.items[0].severity, 'high');
  assert.strictEqual(sandbox.App.state.items[0].stigId, 'WN10-00-000010');
  assert.strictEqual(sandbox.App.state.items[0].findingDetails, 'Found CA');
  assert.strictEqual(sandbox.App.state.items[0].comment, 'DoD PKI certificates deployed and verified via GPO.');
  assert.strictEqual(sandbox.App.state.items[0].status, 'NotAFinding');

  // 7. Answer XML full round-trip + control-char stripping + filename sanitization
  const complexAns = `<?xml version="1.0" encoding="UTF-8"?>
<STIGComments Name="MySTIG"><Vuln ID="V-999">
  <AnswerKey Name="CUSTOM">
    <Answer Index="2" ExpectedStatus="nf"><ValidationCode>Check-Thing</ValidationCode><ValidTrueStatus>o</ValidTrueStatus><ValidTrueComment>True &amp; checked</ValidTrueComment><ValidFalseStatus>na</ValidFalseStatus><ValidFalseComment>False branch</ValidFalseComment></Answer>
    <Answer Index="3" ExpectedStatus="nr"><ValidationCode>Second</ValidationCode><ValidTrueStatus>nf</ValidTrueStatus><ValidTrueComment>Second answer</ValidTrueComment><ValidFalseStatus>o</ValidFalseStatus><ValidFalseComment>Second false</ValidFalseComment></Answer>
  </AnswerKey>
  <AnswerKey Name="ALT">
    <Answer Index="1" ExpectedStatus="o"><ValidationCode>AltCode</ValidationCode><ValidTrueStatus>na</ValidTrueStatus><ValidTrueComment>Alt comment</ValidTrueComment><ValidFalseStatus></ValidFalseStatus><ValidFalseComment></ValidFalseComment></Answer>
  </AnswerKey>
</Vuln></STIGComments>`;
  const parsedComplex = sandbox.parseAnswerXML(complexAns, 'complex:bad?.xml');
  sandbox.App.loadData(parsedComplex);
  assert.strictEqual(sandbox.App.hasUnsavedChanges(), false);
  sandbox.App.state.items[0].comment = 'Updated\x00\x0B\x1Fcomment & <tag>';
  assert.strictEqual(sandbox.App.hasUnsavedChanges(), true);
  const exported = sandbox.generateAnswerXML();
  assert(!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(exported));
  assert(exported.includes('AnswerKey Name="CUSTOM"'));
  assert(exported.includes('Answer Index="2" ExpectedStatus="NF"'));
  assert(exported.includes('<ValidationCode>Check-Thing</ValidationCode>'));
  assert(exported.includes('<ValidTrueComment>Updatedcomment &amp; &lt;tag&gt;</ValidTrueComment>'));
  assert(exported.includes('<ValidFalseStatus>NA</ValidFalseStatus>'));
  assert(exported.includes('<ValidFalseComment>False branch</ValidFalseComment>'));
  assert(exported.includes('Answer Index="3" ExpectedStatus="NR"'));
  assert(exported.includes('<ValidTrueStatus>NF</ValidTrueStatus>'));
  assert(exported.includes('<ValidFalseStatus>O</ValidFalseStatus>'));
  assert(exported.includes('AnswerKey Name="ALT"'));
  assert(exported.includes('<ValidationCode>AltCode</ValidationCode>'));
  assert(exported.includes('<ValidTrueStatus>NA</ValidTrueStatus>'));
  assert.strictEqual(sandbox.getExportFileName(), 'complex_bad__AnswerFile.xml');

  // 8. QA counts & QA filters
  sandbox.App.loadData({
    stigName: 'QA Test',
    stigShortName: 'QATest',
    items: [
      { vulnId: 'V-1', expectedStatus: 'Open', status: 'Open', comment: '', selected: true },
      { vulnId: 'V-2', expectedStatus: 'Open', status: 'NotAFinding', comment: 'Fixed', selected: true },
      { vulnId: 'V-3', expectedStatus: 'NotAFinding', status: 'NotAFinding', comment: '', selected: false }
    ]
  });
  sandbox.App.state.items[1].comment = 'Updated fix';
  const qa = sandbox.App.getQaCounts();
  assert.strictEqual(qa.selected, 2);
  assert.strictEqual(qa.modified, 1);
  assert.strictEqual(qa.override, 1);
  assert.strictEqual(qa.noComment, 1);
  sandbox.App.state.filterQa = 'no-comment';
  assert.deepStrictEqual(Array.from(sandbox.App.getFilteredItems().map((i) => i.vulnId)), ['V-1']);
  sandbox.App.state.filterQa = 'override';
  assert.deepStrictEqual(Array.from(sandbox.App.getFilteredItems().map((i) => i.vulnId)), ['V-2']);
  sandbox.App.state.filterQa = 'modified';
  assert.deepStrictEqual(Array.from(sandbox.App.getFilteredItems().map((i) => i.vulnId)), ['V-2']);
  sandbox.App.state.filterQa = 'selected';
  assert.deepStrictEqual(Array.from(sandbox.App.getFilteredItems().map((i) => i.vulnId)), ['V-1', 'V-2']);

  // 9. Empty ShortName must not fall back to stigName, and clearData purges everything
  sandbox.App.loadData({ stigName: 'Display Title With Spaces', stigShortName: '', stigList: [{ index: 0 }, { index: 1 }], rawSourceContent: 'raw', items: [{ vulnId: 'V-1', status: 'Open', selected: true }] });
  assert(sandbox.generateAnswerXML().includes('<STIGComments Name="">'));
  sandbox.App.clearData();
  assert.strictEqual(sandbox.App.state.items.length, 0);
  assert.strictEqual(sandbox.App.state.stigShortName, '');
  assert.strictEqual(sandbox.App.state.rawSourceContent, '');
  assert.strictEqual(sandbox.App.state.referenceFile, '');
  assert.strictEqual(sandbox.App.state.stigList.length, 0);
  assert.strictEqual(sandbox.App.state.filterQa, 'all');
  assert.strictEqual(sandbox.App.hasUnsavedChanges(), false);

  // 10. Shared normalizers, BOM stripping, malformed CKLB guards, blank ExpectedStatus, single-pass multi-STIG, filename polish
  assert.strictEqual(sandbox.App.normalizeSeverity('cati'), 'high');
  assert.strictEqual(sandbox.App.normalizeSeverity('CAT_1'), 'high');
  assert.strictEqual(sandbox.App.normalizeSeverity('cat-iii'), 'low');
  assert.strictEqual(sandbox.App.normalizeSeverity('cat3'), 'low');
  assert.strictEqual(sandbox.App.normalizeSeverity('medium'), 'medium');
  assert.strictEqual(sandbox.App.normalizeStatus('not_a_finding'), 'NotAFinding');
  assert.strictEqual(sandbox.App.normalizeStatus('pass'), 'NotAFinding');
  assert.strictEqual(sandbox.App.normalizeStatus('fail'), 'Open');
  assert.strictEqual(sandbox.App.normalizeStatus('NA'), 'Not_Applicable');
  assert.strictEqual(sandbox.App.normalizeStatus(''), 'Not_Reviewed');

  // CKL BOM + blank duplicate STIG_DATA does not overwrite populated value + stigIndex='all' + CAT I normalization
  const bomMultiCkl = '\uFEFF' + `<?xml version="1.0" encoding="UTF-8"?><CHECKLIST><STIGS>
    <iSTIG>
      <STIG_INFO><SI_DATA><SID_NAME>title</SID_NAME><SID_DATA>STIG A</SID_DATA></SI_DATA></STIG_INFO>
      <VULN>
        <STIG_DATA><VULN_ATTRIBUTE>Vuln_Num</VULN_ATTRIBUTE><ATTRIBUTE_DATA>V-100</ATTRIBUTE_DATA></STIG_DATA>
        <STIG_DATA><VULN_ATTRIBUTE>Rule_Title</VULN_ATTRIBUTE><ATTRIBUTE_DATA>Original Title</ATTRIBUTE_DATA></STIG_DATA>
        <STIG_DATA><VULN_ATTRIBUTE>Rule_Title</VULN_ATTRIBUTE><ATTRIBUTE_DATA></ATTRIBUTE_DATA></STIG_DATA>
        <STIG_DATA><VULN_ATTRIBUTE>Severity</VULN_ATTRIBUTE><ATTRIBUTE_DATA>cat1</ATTRIBUTE_DATA></STIG_DATA>
        <STATUS>Open</STATUS>
      </VULN>
    </iSTIG>
    <iSTIG>
      <STIG_INFO><SI_DATA><SID_NAME>title</SID_NAME><SID_DATA>STIG B</SID_DATA></SI_DATA></STIG_INFO>
      <VULN>
        <STIG_DATA><VULN_ATTRIBUTE>Vuln_Num</VULN_ATTRIBUTE><ATTRIBUTE_DATA>V-200</ATTRIBUTE_DATA></STIG_DATA>
        <STIG_DATA><VULN_ATTRIBUTE>Severity</VULN_ATTRIBUTE><ATTRIBUTE_DATA>cat_iii</ATTRIBUTE_DATA></STIG_DATA>
        <STATUS>NotAFinding</STATUS>
      </VULN>
    </iSTIG></STIGS></CHECKLIST>`;
  const cklAll = sandbox.parseCKL(bomMultiCkl, 'bom.ckl', 'all');
  assert.strictEqual(cklAll.items.length, 2);
  assert.strictEqual(cklAll.items[0].title, 'Original Title');
  assert.strictEqual(cklAll.items[0].severity, 'high');
  assert.strictEqual(cklAll.items[1].severity, 'low');
  assert.deepStrictEqual(Array.from(cklAll.skippedStigNames), []);

  // CKLB BOM + malformed entry/rules/module.name guards + stigIndex='all'
  const bomMultiCklb = '\uFEFF' + JSON.stringify({
    stigs: [
      { display_name: 'A', 'evaluate-stig': { module: { name: 12345 } }, rules: [{ group_id: 'V-A', status: 'nf' }] },
      { display_name: 'B', rules: [{ group_id: 'V-B', status: 'o' }] }
    ]
  });
  const cklbAll = sandbox.parseCKLB(bomMultiCklb, 'bom.cklb', 'all');
  assert.strictEqual(cklbAll.items.length, 2);
  assert.deepStrictEqual(Array.from(cklbAll.items.map((i) => i.vulnId)), ['V-A', 'V-B']);
  assert.deepStrictEqual(Array.from(cklbAll.skippedStigNames), []);
  assert.throws(() => sandbox.parseCKLB(JSON.stringify({ stigs: [null] }), 'null-entry.cklb'), /invalid STIG entry/);
  assert.throws(() => sandbox.parseCKLB(JSON.stringify({ stigs: [{ rules: 'bad' }] }), 'bad-rules.cklb'), /expected array/);
  assert.throws(() => sandbox.parseCKLB(JSON.stringify({ stigs: [{ rules: [null] }] }), 'null-rule.cklb'), /rule at index 0.*invalid/);

  // Answer XML BOM + blank ExpectedStatus preserved without turning into NR
  const blankExpectedXml = '\uFEFF' + `<?xml version="1.0" encoding="UTF-8"?>
<STIGComments Name="BlankExp"><Vuln ID="V-55">
  <AnswerKey Name="DEFAULT">
    <Answer Index="1" ExpectedStatus="">
      <ValidationCode></ValidationCode>
      <ValidTrueStatus>NF</ValidTrueStatus>
      <ValidTrueComment>Matches any scan status</ValidTrueComment>
      <ValidFalseStatus></ValidFalseStatus>
      <ValidFalseComment></ValidFalseComment>
    </Answer>
  </AnswerKey>
</Vuln></STIGComments>`;
  const parsedBlankExp = sandbox.parseAnswerXML(blankExpectedXml, 'Win10_AnswerFile.xml');
  sandbox.App.loadData(parsedBlankExp);
  assert.strictEqual(sandbox.App.state.items[0].expectedStatus, '');
  assert.strictEqual(sandbox.App.state.items[0].status, 'NotAFinding');
  assert.strictEqual(sandbox.App.isItemOverride(sandbox.App.state.items[0]), false);
  assert(sandbox.generateAnswerXML().includes('ExpectedStatus=""'));

  // Export filename deduplication and Windows reserved name protection
  assert.strictEqual(sandbox.getExportFileName(), 'Win10_AnswerFile.xml');
  sandbox.App.state.sourceFile = 'CON.ckl';
  assert.strictEqual(sandbox.getExportFileName(), '_CON_AnswerFile.xml');
  sandbox.App.state.sourceFile = 'nul.report.xml';
  assert.strictEqual(sandbox.getExportFileName(), '_nul.report_AnswerFile.xml');

  // 11. Built artifact CSP hashes, static hardening, permissions, LF endings, and checksum
  const totalGroups = 11;
  const requireDist = process.argv.includes('--require-dist');
  const distHtmlPath = path.join(rootDir, 'dist/eval-stig-answer.html');
  const distShaPath = distHtmlPath + '.sha256';
  let ranGroups = totalGroups - 1;
  let skippedGroups = 0;

  if (!fs.existsSync(distHtmlPath)) {
    if (requireDist) {
      throw new Error('Missing dist/eval-stig-answer.html (--require-dist was specified)');
    }
    console.log('SKIP: group 11 (dist/eval-stig-answer.html not found; run ./build.sh or .\\build.ps1)');
    skippedGroups = 1;
  } else {
    ranGroups = totalGroups;
    const htmlBuf = fs.readFileSync(distHtmlPath);
    const htmlText = htmlBuf.toString('utf8');
    const cspMatch = htmlText.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert(cspMatch, 'Missing CSP meta tag in dist/eval-stig-answer.html');
    const csp = cspMatch[1];

    const extractHashes = (dir) => {
      const dm = csp.match(new RegExp(dir + '\\s+([^;]+)'));
      assert(dm, 'Missing CSP directive ' + dir);
      return Array.from(dm[1].matchAll(/'sha256-([^']+)'/g), (x) => x[1]);
    };
    const shaB64 = (str) => crypto.createHash('sha256').update(Buffer.from(str, 'utf8')).digest('base64');

    const styles = Array.from(htmlText.matchAll(/<style>([\s\S]*?)<\/style>/g), (x) => x[1]);
    const scripts = Array.from(htmlText.matchAll(/<script>([\s\S]*?)<\/script>/g), (x) => x[1]);
    assert.strictEqual(styles.length, (htmlText.match(/<style>/g) || []).length, 'Unbalanced <style> tags in dist');
    assert.strictEqual(scripts.length, (htmlText.match(/<script>/g) || []).length, 'Unbalanced <script> tags in dist');
    assert.deepStrictEqual(extractHashes('style-src'), styles.map(shaB64));
    assert.deepStrictEqual(extractHashes('script-src'), scripts.map(shaB64));
    assert(!htmlText.includes('\r'), 'Unexpected CR/CRLF line ending in dist/eval-stig-answer.html');
    assert(!/https?:\/\//.test(htmlText), 'Unexpected external URL in dist');
    assert(!/\sstyle=/.test(htmlText), 'Unexpected inline style attribute in dist');
    assert(!/\.style\./.test(htmlText), 'Unexpected .style. mutation in dist');
    assert(!/\son[a-z]+=/.test(htmlText), 'Unexpected inline event handler in dist');

    if (process.platform !== 'win32') {
      const mode = fs.statSync(distHtmlPath).mode & 0o777;
      assert.strictEqual(mode & 0o444, 0o444, 'dist/eval-stig-answer.html must be readable (expected 0644, got 0' + mode.toString(8) + ')');
    }

    if (fs.existsSync(distShaPath)) {
      const expectedHex = fs.readFileSync(distShaPath, 'utf8').trim().split(/\s+/)[0].toLowerCase();
      const actualHex = crypto.createHash('sha256').update(htmlBuf).digest('hex');
      assert.strictEqual(actualHex, expectedHex, 'dist/eval-stig-answer.html.sha256 mismatch');
    } else if (requireDist) {
      throw new Error('Missing dist/eval-stig-answer.html.sha256 (--require-dist was specified)');
    } else {
      console.log('SKIP: dist/eval-stig-answer.html.sha256 not found');
    }
  }

  if (skippedGroups > 0) {
    console.log('PASS: ' + ranGroups + '/' + totalGroups + ' verification groups succeeded (' + skippedGroups + ' skipped).');
  } else {
    console.log('PASS: all ' + ranGroups + ' verification groups succeeded.');
  }
}

runSuite();
