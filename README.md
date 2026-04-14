# Eval-STIG Answer File Generator

A browser-based tool for creating and editing [DISA Evaluate-STIG](https://www.niwcatlantic.navy.mil/Technology/SCAP/) answer files. Import STIG checklists from STIG Viewer (`.ckl`, `.cklb`) or edit existing answer files (`.xml`), then export properly formatted XML for use with Evaluate-STIG.

The distributed artifact is a single self-contained HTML file with zero runtime dependencies, so it can run on any system with a modern web browser, including air-gapped DoD networks.

![Import Screen](screenshots/import-screen.png)

![Editor with Detail View](screenshots/editor-detail.png)

![XML Output](screenshots/xml-output.png)

## Features

- **Import from multiple formats** -- STIG Viewer 2.x (.ckl), STIG Viewer 3.x (.cklb), or existing Evaluate-STIG answer files (.xml)
- **Filter and search** -- Filter by status (Open, Not a Finding, Not Applicable, Not Reviewed) and severity (CAT I/II/III). Full-text search across Vuln ID, Rule ID, STIG ID, title, and description.
- **Bulk operations** -- Select multiple items and set status in bulk
- **Per-item editing** -- Set Expected Status (what the scan produces), Override Status (what to change it to), and comments for each check
- **Selective export** -- Choose which items to include in the output answer file
- **Three export methods** -- Download file, copy XML to clipboard, or view/select XML in a modal
- **Keyboard navigation** -- Arrow keys and j/k to navigate, Space to toggle selection
- **No data leaves the browser** -- All processing happens client-side with no network requests, storage, or persistence

## Quick Start

1. Open `dist/eval-stig-answer.html` in any modern web browser
2. Choose an import method:
   - **New from CKL** -- Import a STIG Viewer 2.x checklist
   - **New from CKLB** -- Import a STIG Viewer 3.x checklist
   - **Edit Existing** -- Import a previously created answer file
3. **Verify the ShortName** in the toolbar. This value must exactly match the STIG's ShortName in Evaluate-STIG. The tool pre-fills it from the imported file, but the auto-detected value may not match. Run `Evaluate-STIG.ps1 -ListSupportedProducts` to see all valid ShortNames.
4. Set the **Expected Status** (what the scan produces) and **Override Status** (what you want to change it to) for each item, along with a comment.
5. Use search and filters to focus the list, then export only the selected items using Download, Copy to Clipboard, or Show XML.

## Important: Verify the ShortName

The `ShortName` field in the toolbar controls the `<STIGComments Name="...">` attribute in the exported XML. Evaluate-STIG uses this value to match answer files to STIGs. **If the ShortName is wrong, the answer file will be silently ignored.**

The tool auto-detects the ShortName from the imported file, but the auto-detected value does not always match Evaluate-STIG's internal identifier. For example:

| Auto-detected | Correct ShortName |
|---------------|-------------------|
| `MozillaFirefox` | `Firefox` |
| `Adobe_Reader_DC_Track_STIG` | `AdobeReaderDCContinuous` |

Always confirm the ShortName by running:

```powershell
.\Evaluate-STIG.ps1 -ListSupportedProducts
```

## Supported STIGs

This tool works with any STIG that produces a valid `.ckl` or `.cklb` checklist. Tested with:

- Windows Server 2022 STIG
- Windows 10 STIG
- Cisco IOS-XE NDM STIG
- Cisco IOS-XE Switch STIG
- Cisco IOS-XE Router STIG

## Building from Source

The source code is organized as separate HTML, CSS, and JavaScript modules in `src/`. The build script inlines those assets into the single-file artifact under `dist/`.

**Prerequisites:** Bash shell (macOS, Linux, or WSL on Windows)

```bash
./build.sh
```

Output: `dist/eval-stig-answer.html`

During development, open [src/index.html](/Users/jacobhenson/github/eval-stig-answerfile-generator/src/index.html) directly for quick iteration, then run `./build.sh` before publishing or sharing the bundled version.

### Project Structure

```
eval-stig-answer/
  src/
    index.html        # HTML shell with import and editor screens
    styles.css        # Dark theme CSS with custom properties
    app.js            # Application state management
    ui.js             # DOM event wiring and rendering
    parser-ckl.js     # STIG Viewer 2.x CKL parser
    parser-cklb.js    # STIG Viewer 3.x CKLB parser
    parser-answer.js  # Evaluate-STIG answer XML parser
    exporter.js       # Answer file XML generator and download
  dist/
    eval-stig-answer.html   # Bundled single-file output
  build.sh            # Build script to inline CSS/JS into one HTML file
  test-files/         # Sample files for testing
```

## Data Handling

This tool processes all data locally within the browser session. No information is transmitted, stored, or persisted beyond the current session. No data is written to disk, local storage, cookies, or any external system. All data is purged from memory upon closing or navigating away from the page.

This tool operates in accordance with NIST SP 800-53 Rev. 5 controls for information handling, including SC-28 (Protection of Information at Rest), SC-8 (Transmission Confidentiality and Integrity), and MP-6 (Media Sanitization) -- no residual data remains after session termination.

## License

[Unlicense](LICENSE) -- Public domain. No restrictions.
