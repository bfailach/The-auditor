/**
 * A small, hand-checked list of popular front-end libraries and the version ranges
 * with published security advisories. The worker reads each library's version from the
 * page itself (window.jQuery.fn.jquery and similar), so nothing is guessed from file
 * names. Extend this list as advisories come out; each entry names its advisory.
 */
export interface VulnRange {
  /** semver range of affected versions */
  range: string;
  fixedIn: string;
  advisory: string;
  summary: string;
}

export const VULNERABLE_LIBRARIES: Record<string, VulnRange[]> = {
  jquery: [
    { range: "<3.5.0", fixedIn: "3.5.0", advisory: "CVE-2020-11022, CVE-2020-11023", summary: "cross-site scripting when passing HTML to DOM methods" },
    { range: "<3.4.0", fixedIn: "3.4.0", advisory: "CVE-2019-11358", summary: "prototype pollution in jQuery.extend" },
  ],
  "jquery-ui": [
    { range: "<1.13.0", fixedIn: "1.13.0", advisory: "CVE-2021-41182, CVE-2021-41183, CVE-2021-41184", summary: "cross-site scripting through widget options" },
    { range: "<1.13.2", fixedIn: "1.13.2", advisory: "CVE-2022-31160", summary: "cross-site scripting in checkboxradio labels" },
  ],
  bootstrap: [
    { range: "<3.4.1 || >=4.0.0 <4.3.1", fixedIn: "3.4.1 / 4.3.1", advisory: "CVE-2019-8331", summary: "cross-site scripting in tooltip and popover data-template" },
  ],
  angularjs: [
    { range: "<1.8.0", fixedIn: "1.8.0", advisory: "CVE-2020-7676", summary: "cross-site scripting through <option> in <select>; AngularJS 1.x is also past end of life" },
  ],
  lodash: [
    { range: "<4.17.21", fixedIn: "4.17.21", advisory: "CVE-2021-23337", summary: "command injection through template" },
  ],
  moment: [
    { range: ">=2.18.0 <2.29.4", fixedIn: "2.29.4", advisory: "CVE-2022-31129", summary: "slow parsing of long inputs (ReDoS)" },
  ],
  handlebars: [
    { range: "<4.7.7", fixedIn: "4.7.7", advisory: "CVE-2021-23369", summary: "remote code execution when compiling untrusted templates" },
  ],
  dompurify: [
    { range: "<2.5.4 || >=3.0.0 <3.1.3", fixedIn: "2.5.4 / 3.1.3", advisory: "CVE-2024-45801", summary: "sanitiser bypass through deep nesting" },
  ],
};
