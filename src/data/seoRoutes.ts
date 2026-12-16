import type { OutputFormat } from '../utils/jsonEngine';

export type OutputViewMode = 'code' | 'tree';

export interface SeoStep {
  title: string;
  description: string;
}

export interface SeoTip {
  title: string;
  exampleBad?: string;
  exampleGood?: string;
  explanation: string;
}

export interface SeoFaq {
  question: string;
  answer: string;
}

export interface SeoRouteConfig {
  path: string;
  navLabel: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  subtitle: string;
  defaultFormat: OutputFormat;
  defaultViewMode: OutputViewMode;
  defaultCsvTablePreview?: boolean;
  highlightAutoFix?: boolean;
  sampleJson: string;
  steps: SeoStep[];
  tips: SeoTip[];
  faqs: SeoFaq[];
}

export const SAMPLE_STANDARD_JSON = `{
  "service": "PureJSON Studio",
  "version": "2.4.0",
  "privacy": {
    "clientSideOnly": true,
    "networkUploads": false,
    "spec": "RFC 8259"
  },
  "endpoints": [
    {
      "id": "ep_01",
      "method": "GET",
      "path": "/v2/customers",
      "rateLimitPerMin": 1200,
      "deprecated": false,
      "tags": ["billing", "public"]
    },
    {
      "id": "ep_02",
      "method": "POST",
      "path": "/v2/invoices/export",
      "rateLimitPerMin": 300,
      "deprecated": false,
      "tags": ["exports", "csv"]
    }
  ],
  "maintainer": {
    "team": "Platform Core",
    "region": "eu-west-1"
  }
}`;

export const SAMPLE_CSV_JSON = `[
  {
    "id": 101,
    "name": "Maya Lin",
    "role": "Staff Engineer",
    "department": "Infrastructure",
    "location": { "city": "Seattle", "country": "US" },
    "active": true
  },
  {
    "id": 102,
    "name": "Jonas Weber",
    "role": "Product Designer",
    "department": "Design Systems",
    "location": { "city": "Berlin", "country": "DE" },
    "active": true
  },
  {
    "id": 103,
    "name": "Priya Nair",
    "role": "Data Architect",
    "department": "Analytics",
    "location": { "city": "Toronto", "country": "CA" },
    "active": false
  }
]`;

export const SAMPLE_BROKEN_JSON = `{
  // Configuration exported from local dev script
  projectName: 'analytics-pipeline',
  'retries': 3,
  enabled: True,
  tags: [
    'telemetry',
    'batch',
  ],
  limits: {
    maxRows: 50000
    timeoutMs: 12000,
  },
}`;

export const SEO_ROUTES: SeoRouteConfig[] = [
  {
    path: '/',
    navLabel: 'Formatter',
    title: 'JSON Formatter & Validator',
    metaTitle: 'PureJSON – Online JSON Formatter, Validator & Beautifier',
    metaDescription:
      'Format, beautify, and validate JSON against RFC 8259 with exact line/column error diagnostics and 1-click auto-fix. 100% client-side in your browser.',
    h1: 'JSON Formatter, Validator & Beautifier',
    subtitle:
      'Beautify raw JSON, inspect syntax errors with exact line and column numbers, and convert formats locally without uploading a single byte.',
    defaultFormat: 'formatted',
    defaultViewMode: 'code',
    sampleJson: SAMPLE_STANDARD_JSON,
    steps: [
      {
        title: 'Paste or upload raw JSON',
        description:
          'Paste raw JSON directly or drop a .json file into the left editor.',
      },
      {
        title: 'Validate and choose indentation',
        description:
          'Validate RFC 8259 syntax in a Web Worker with custom indentation.',
      },
      {
        title: 'Inspect, copy, or export',
        description:
          'Inspect blocks in Code or Tree View, then copy or download JSON.',
      },
    ],
    tips: [
      {
        title: 'Trailing commas after the final item',
        exampleBad: '{"status": "ok", "code": 200,}',
        exampleGood: '{"status": "ok", "code": 200}',
        explanation:
          'JavaScript allows trailing commas in object literals, but strict RFC 8259 JSON forbids a comma right before } or ].',
      },
      {
        title: 'Single quotes instead of double quotes',
        exampleBad: "{'name': 'PureJSON'}",
        exampleGood: '{"name": "PureJSON"}',
        explanation:
          'Every property key and string value in valid JSON must be wrapped in standard double quotes ("), never single quotes.',
      },
      {
        title: 'Unquoted object keys or comments',
        exampleBad: '{ name: "api" /* note */ }',
        exampleGood: '{ "name": "api" }',
        explanation:
          'Standard JSON does not permit // or /* */ comments or bare JavaScript identifiers as object keys.',
      },
      {
        title: 'Missing or mismatched brackets { } and [ ]',
        exampleBad: '{"items": [1, 2, 3}',
        exampleGood: '{"items": [1, 2, 3]}',
        explanation:
          'Every opening brace { or bracket [ must have a matching closing pair in the exact reverse order it was opened.',
      },
    ],
    faqs: [
      {
        question: 'Is my JSON data sent to any server when I format or validate it?',
        answer:
          'No. All parsing runs **100% locally in your browser** via JavaScript and a Web Worker—**zero data leaves your device**.',
      },
      {
        question: 'What JSON standard does PureJSON validate against?',
        answer:
          'PureJSON validates strictly against **RFC 8259**, ensuring full compatibility with **REST APIs, databases, and strict JSON parsers**.',
      },
      {
        question: 'Can I format large JSON files without freezing my browser tab?',
        answer:
          'Yes. Heavy parsing runs in a **dedicated Web Worker thread**, keeping scrolling and editing smooth on large files.',
      },
    ],
  },
  {
    path: '/json-minifier',
    navLabel: 'Minifier',
    title: 'Online JSON Minifier & Compressor',
    metaTitle: 'Online JSON Minifier & Compressor – PureJSON',
    metaDescription:
      'Compress and minify JSON payloads by stripping unnecessary whitespace and line breaks while verifying valid RFC 8259 syntax locally.',
    h1: 'Online JSON Minifier & Compressor',
    subtitle:
      'Strip indentation, spaces, and line breaks to shrink JSON payload size for HTTP requests, environment variables, and local storage.',
    defaultFormat: 'minified',
    defaultViewMode: 'code',
    sampleJson: SAMPLE_STANDARD_JSON,
    steps: [
      {
        title: 'Insert formatted JSON',
        description:
          'Paste formatted JSON or drop a .json file into the left editor.',
      },
      {
        title: 'Review byte savings',
        description:
          'Strip whitespace in a Web Worker while checking RFC 8259 JSON validity.',
      },
      {
        title: 'Copy or download .min.json',
        description:
          'Verify structure in Tree View, then copy or download your .min.json file.',
      },
    ],
    tips: [
      {
        title: 'Avoid minifying invalid JSON with comments',
        exampleBad: '{\n  // api key\n  "active": true\n}',
        exampleGood: '{"active":true}',
        explanation:
          'Always strip comments before minifying, or use 1-Click Auto-Fix first so your single-line output remains valid.',
      },
      {
        title: 'Preserving whitespace inside string values',
        exampleBad: '"note": "line 1\\nline 2"',
        exampleGood: '{"note":"line 1\\nline 2"}',
        explanation:
          'A compliant JSON minifier only removes formatting whitespace outside strings—escaped \\n characters inside strings stay intact.',
      },
    ],
    faqs: [
      {
        question: 'Does minifying JSON change any data or keys?',
        answer:
          'No. It only strips **structural whitespace outside strings**, leaving every key, value, and array **100% identical**.',
      },
      {
        question: 'How much smaller does JSON get when minified?',
        answer:
          'Indented payloads typically shrink by **20% to 45%**, reducing bytes before gzip or Brotli transport.',
      },
      {
        question: 'Can I re-expand minified JSON later?',
        answer:
          'Yes. Click **Format (2 Spaces or 4 Spaces)** anytime to restore readable indentation.',
      },
    ],
  },
  {
    path: '/json-to-csv',
    navLabel: 'JSON to CSV',
    title: 'JSON to CSV Converter',
    metaTitle: 'JSON to CSV Converter with Table Preview – PureJSON',
    metaDescription:
      'Convert nested JSON arrays and objects into RFC 4180 compliant CSV spreadsheets with instant table preview and download. 100% browser-based.',
    h1: 'JSON to CSV Converter',
    subtitle:
      'Flatten nested JSON objects and arrays into clean, Excel-ready CSV spreadsheets with an instant interactive table preview.',
    defaultFormat: 'csv',
    defaultViewMode: 'code',
    defaultCsvTablePreview: true,
    sampleJson: SAMPLE_CSV_JSON,
    steps: [
      {
        title: 'Provide a JSON array or object',
        description:
          'Paste a JSON array or RFC 8259 API object into the editor.',
      },
      {
        title: 'Preview the flattened table',
        description:
          'Flatten nested JSON keys via Web Worker into an interactive table preview.',
      },
      {
        title: 'Export as RFC 4180 CSV',
        description:
          'Inspect nodes in Tree View, or download an RFC 4180 .csv file.',
      },
    ],
    tips: [
      {
        title: 'Inconsistent keys across array objects',
        exampleBad: '[{"id": 1}, {"id": 2, "email": "a@b.com"}]',
        exampleGood: 'id,email\n1,\n2,a@b.com',
        explanation:
          'PureJSON scans every item in your array to build a unified column header list, leaving empty cells where optional keys are absent.',
      },
      {
        title: 'Commas and quotes inside values',
        exampleBad: 'Seattle, WA',
        exampleGood: '"Seattle, WA"',
        explanation:
          'Values containing commas, quotes, or line breaks are automatically wrapped in double quotes per RFC 4180 so spreadsheets parse columns accurately.',
      },
    ],
    faqs: [
      {
        question: 'How does PureJSON handle nested objects when converting to CSV?',
        answer:
          'Nested objects flatten into **dot-notation headers** (like `location.city`), while primitive arrays join with **semicolons**.',
      },
      {
        question: 'What if my JSON is wrapped in a single response object like { "data": [...] }?',
        answer:
          'PureJSON automatically detects **single-array API wrappers** and extracts the inner records into CSV rows.',
      },
      {
        question: 'Is the exported CSV compatible with Excel and Google Sheets?',
        answer:
          'Yes. Output follows **RFC 4180 escaping**, so commas, quotes, and newlines open cleanly in Excel and Sheets.',
      },
    ],
  },
  {
    path: '/json-to-yaml',
    navLabel: 'JSON to YAML',
    title: 'JSON to YAML Converter',
    metaTitle: 'JSON to YAML Converter Online – PureJSON',
    metaDescription:
      'Convert JSON to clean, readable YAML for Kubernetes, Docker Compose, GitHub Actions, and OpenAPI specs locally in your browser.',
    h1: 'JSON to YAML Converter',
    subtitle:
      'Transform JSON payloads into clean, properly indented YAML configuration files for Kubernetes manifests, CI pipelines, and OpenAPI specs.',
    defaultFormat: 'yaml',
    defaultViewMode: 'code',
    sampleJson: SAMPLE_STANDARD_JSON,
    steps: [
      {
        title: 'Paste your JSON configuration',
        description:
          'Paste any valid RFC 8259 JSON object or array into the editor.',
      },
      {
        title: 'Inspect the generated YAML',
        description:
          'Convert nested JSON to 2-space YAML locally using a Web Worker.',
      },
      {
        title: 'Copy or download .yaml',
        description:
          'Inspect nodes in Tree View, then copy or download your .yaml file.',
      },
    ],
    tips: [
      {
        title: 'Strings that look like booleans or numbers',
        exampleBad: 'version: 1.0 (interpreted as float)',
        exampleGood: 'version: "1.0"',
        explanation:
          'PureJSON automatically quotes ambiguous strings like "true", "yes", "null", or numeric strings so YAML parsers preserve string types.',
      },
      {
        title: 'Strings containing colons or hashes',
        exampleBad: 'url: https://example.com # unsafe if unquoted',
        exampleGood: 'url: "https://example.com"',
        explanation:
          'Values containing ": " or "#" are quoted safely so YAML parsers never mistake them for inline mappings or comments.',
      },
    ],
    faqs: [
      {
        question: 'Does YAML preserve all JSON data types?',
        answer:
          'Yes. **YAML 1.2 is a superset of JSON**, preserving strings, numbers, booleans, nulls, maps, and arrays accurately.',
      },
      {
        question: 'How are multiline strings converted to YAML?',
        answer:
          'Strings with newlines automatically render as **YAML literal block scalars (`|`)** for clean readability.',
      },
      {
        question: 'Can I sort keys alphabetically before converting to YAML?',
        answer:
          'Yes. Enable **Sort Keys (A-Z)** to generate deterministic, diff-friendly YAML output.',
      },
    ],
  },
  {
    path: '/json-to-typescript',
    navLabel: 'JSON to TS',
    title: 'JSON to TypeScript Interface Generator',
    metaTitle: 'JSON to TypeScript Interface Generator – PureJSON',
    metaDescription:
      'Generate clean, strongly typed TypeScript interfaces from any JSON payload with automatic nested types and optional property inference.',
    h1: 'JSON to TypeScript Interface Generator',
    subtitle:
      'Infer accurate TypeScript interfaces from sample API responses, complete with nested object extraction, union types, and optional fields.',
    defaultFormat: 'typescript',
    defaultViewMode: 'code',
    sampleJson: SAMPLE_STANDARD_JSON,
    steps: [
      {
        title: 'Paste a sample JSON response',
        description:
          'Paste an RFC 8259 JSON payload or API response into the editor.',
      },
      {
        title: 'Review inferred TypeScript interfaces',
        description:
          'Infer nested TypeScript interfaces and optional fields via Web Worker.',
      },
      {
        title: 'Copy or download .ts definitions',
        description:
          'Inspect types or Tree View, then copy or download your .ts file.',
      },
    ],
    tips: [
      {
        title: 'Optional properties across array items',
        exampleBad: '[{ "id": 1 }, { "id": 2, "note": "hi" }]',
        exampleGood: 'export interface Item {\n  id: number;\n  note?: string;\n}',
        explanation:
          'PureJSON inspects every element of an array of objects and marks keys that appear in only some elements as optional (?).',
      },
      {
        title: 'Hyphenated or special property names',
        exampleBad: 'content-type: string;',
        exampleGood: '"content-type": string;',
        explanation:
          'Keys that are not valid JavaScript identifiers (like kebab-case headers) are automatically quoted in the generated interface.',
      },
    ],
    faqs: [
      {
        question: 'How are nested objects named in the generated TypeScript?',
        answer:
          'Nested objects derive **PascalCase interface names** from their parent property key with **automatic deduplication**.',
      },
      {
        question: 'What happens if an array contains mixed types like numbers and strings?',
        answer:
          'PureJSON infers a **TypeScript union array** such as `(string | number)[]` instead of `any[]`.',
      },
      {
        question: 'Are empty arrays typed as any[] or unknown[]?',
        answer:
          'Empty arrays default to **`unknown[]`**, keeping strict TypeScript **`noImplicitAny`** rules satisfied.',
      },
    ],
  },
  {
    path: '/fix-invalid-json',
    navLabel: 'Auto-Fix JSON',
    title: 'JSON Repair & Auto-Fix Tool',
    metaTitle: 'Fix Invalid JSON Online – 1-Click JSON Repair Tool – PureJSON',
    metaDescription:
      'Automatically fix broken JSON syntax including trailing commas, single quotes, unquoted keys, comments, and missing brackets in one click.',
    h1: 'JSON Repair & 1-Click Auto-Fix',
    subtitle:
      'Pinpoint broken syntax with plain-English diagnostics and automatically repair trailing commas, single quotes, unquoted keys, comments, and unclosed braces.',
    defaultFormat: 'formatted',
    defaultViewMode: 'code',
    highlightAutoFix: true,
    sampleJson: SAMPLE_BROKEN_JSON,
    steps: [
      {
        title: 'Paste your broken JSON snippet',
        description:
          'Paste malformed JSON, JS objects, or config snippets into the editor.',
      },
      {
        title: 'Inspect the exact error line',
        description:
          'View exact RFC 8259 line and column errors highlighted in the gutter.',
      },
      {
        title: 'Click 1-Click Auto-Fix',
        description:
          'Repair syntax in a Web Worker and verify clean JSON in Tree View.',
      },
    ],
    tips: [
      {
        title: 'Missing commas between consecutive lines',
        exampleBad: '{\n  "maxRows": 50000\n  "timeoutMs": 12000\n}',
        exampleGood: '{\n  "maxRows": 50000,\n  "timeoutMs": 12000\n}',
        explanation:
          'When copying config lines manually, missing commas between properties are common—Auto-Fix detects adjacent values and inserts commas cleanly.',
      },
      {
        title: 'Python literals (True, False, None) or JS undefined',
        exampleBad: '{"enabled": True, "note": None}',
        exampleGood: '{"enabled": true, "note": null}',
        explanation:
          'Auto-Fix normalizes Python-cased booleans and undefined/NaN literals into valid lowercase JSON true, false, and null.',
      },
    ],
    faqs: [
      {
        question: 'What types of broken JSON can 1-Click Auto-Fix repair?',
        answer:
          'It fixes **trailing commas, single quotes, unquoted keys, comments, missing commas**, Python literals, and **unclosed brackets**.',
      },
      {
        question: 'Will Auto-Fix accidentally modify text inside valid strings?',
        answer:
          'No. Its **state-machine parser tracks string boundaries**, keeping URLs and punctuation inside values intact.',
      },
      {
        question: 'Can I see what changes Auto-Fix made?',
        answer:
          'Yes. A **live summary banner** lists every syntax repair applied to your JSON.',
      },
    ],
  },
  {
    path: '/json-tree-viewer',
    navLabel: 'Tree Viewer',
    title: 'Interactive JSON Tree Viewer',
    metaTitle: 'Interactive JSON Tree Viewer & Explorer – PureJSON',
    metaDescription:
      'Explore complex nested JSON files in an interactive collapsible tree view with instant key/value search and JSONPath copy.',
    h1: 'Interactive JSON Tree Viewer',
    subtitle:
      'Navigate deeply nested JSON structures visually, expand or collapse branches, search keys and values, and copy exact JSONPaths.',
    defaultFormat: 'formatted',
    defaultViewMode: 'tree',
    sampleJson: SAMPLE_STANDARD_JSON,
    steps: [
      {
        title: 'Load any JSON structure',
        description:
          'Paste RFC 8259 JSON or drop a .json file into the left editor.',
      },
      {
        title: 'Search and filter nodes',
        description:
          'Parse large JSON in a Web Worker and filter keys in Tree View.',
      },
      {
        title: 'Expand, collapse, and copy paths',
        description:
          'Toggle Tree View branches and copy exact JSONPath expressions in one click.',
      },
    ],
    tips: [
      {
        title: 'Exploring deep arrays quickly',
        exampleBad: 'Scrolling thousands of lines of raw brackets',
        exampleGood: 'Collapse All -> expand only $.endpoints[1]',
        explanation:
          'Use Collapse All to inspect top-level keys first, then expand only the specific branch you are debugging.',
      },
      {
        title: 'Distinguishing string numbers from real numbers',
        exampleBad: '"42" vs 42',
        exampleGood: 'Color-coded primitive types in Tree View',
        explanation:
          'Tree View visually distinguishes strings, numbers, booleans, and null values alongside item counts for arrays and objects.',
      },
    ],
    faqs: [
      {
        question: 'Can I search inside deeply nested objects in Tree View?',
        answer:
          'Yes. Live search **highlights matching keys and values** and **auto-expands parent branches**.',
      },
      {
        question: 'How do I copy the path to a nested JSON property?',
        answer:
          'Hover any node and click **Path** to copy its **dot/bracket JSONPath** (e.g. `$.endpoints[0].path`).',
      },
      {
        question: 'Can I switch back to raw syntax-highlighted Code View?',
        answer:
          'Yes. Toggle **Code View** and **Tree View** anytime without re-parsing your JSON.',
      },
    ],
  },
];

export function getRouteConfig(pathname: string): SeoRouteConfig {
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  return SEO_ROUTES.find((r) => r.path === normalized) || SEO_ROUTES[0];
}
