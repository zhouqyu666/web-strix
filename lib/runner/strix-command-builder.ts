import { assertSafePath, assertSafeTarget } from '../security/path-guard.ts';

export type ScanMode = 'quick' | 'full';

export type StrixCommandInput = {
  target: string;
  extra_targets?: string[];
  scan_mode?: ScanMode;
  instruction?: string;
  instruction_file?: string;
  non_interactive?: boolean;
  bin?: string;
};

export type BuiltCommand = {
  bin: string;
  args: string[];
  redacted_command: string;
};

function assertSafeInstruction(instruction: string): void {
  if (instruction.includes('\0')) {
    throw new Error('instruction contains invalid null byte');
  }

  if (instruction.length > 4000) {
    throw new Error('instruction is too long (max 4000 chars)');
  }
}

export function buildStrixCommand(input: StrixCommandInput): BuiltCommand {
  if (!input || typeof input !== 'object') {
    throw new Error('input is required');
  }

  const bin = input.bin?.trim() || process.env.STRIX_BIN || 'strix';
  const scanMode: ScanMode = input.scan_mode ?? 'quick';

  if (!['quick', 'full'].includes(scanMode)) {
    throw new Error('scan_mode must be quick or full');
  }

  assertSafeTarget(input.target);
  for (const target of input.extra_targets ?? []) {
    assertSafeTarget(target);
  }

  if (input.instruction) {
    assertSafeInstruction(input.instruction);
  }

  if (input.instruction_file) {
    assertSafePath(input.instruction_file, 'instruction_file');
  }

  const args: string[] = [];
  const nonInteractive = input.non_interactive ?? true;

  if (nonInteractive) {
    args.push('-n');
  }

  args.push('--target', input.target);
  for (const t of input.extra_targets ?? []) {
    args.push('-t', t);
  }

  args.push('--scan-mode', scanMode);

  if (input.instruction) {
    args.push('--instruction', input.instruction);
  }

  if (input.instruction_file) {
    args.push('--instruction-file', input.instruction_file);
  }

  const redactedArgs = args.map((arg) => (arg.length > 100 ? `${arg.slice(0, 97)}...` : arg));

  return {
    bin,
    args,
    redacted_command: [bin, ...redactedArgs].join(' '),
  };
}
