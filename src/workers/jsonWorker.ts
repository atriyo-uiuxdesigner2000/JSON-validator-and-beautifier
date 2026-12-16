import {
  autoFixJson,
  processJsonInput,
  type AutoFixResult,
  type IndentOption,
  type OutputFormat,
  type ProcessResult,
} from '../utils/jsonEngine';

export type WorkerRequest =
  | {
      id: number;
      type: 'process';
      raw: string;
      format: OutputFormat;
      indent: IndentOption;
      sortKeys: boolean;
    }
  | {
      id: number;
      type: 'autofix';
      raw: string;
      indent: IndentOption;
    };

export type WorkerResponse =
  | {
      id: number;
      type: 'process';
      result: ProcessResult;
    }
  | {
      id: number;
      type: 'autofix';
      result: AutoFixResult;
    };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  if (msg.type === 'process') {
    const result = processJsonInput(msg.raw, {
      format: msg.format,
      indent: msg.indent,
      sortKeys: msg.sortKeys,
    });
    const response: WorkerResponse = { id: msg.id, type: 'process', result };
    self.postMessage(response);
  } else if (msg.type === 'autofix') {
    const result = autoFixJson(msg.raw, msg.indent);
    const response: WorkerResponse = { id: msg.id, type: 'autofix', result };
    self.postMessage(response);
  }
};
