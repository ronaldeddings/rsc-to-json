/**
 * React Server Components (RSC) Parser
 * 
 * A TypeScript library for parsing RSC network payloads into JSON
 */

// Main exports
export { RSCParser } from './parser';
export { resolveReferences } from './resolver';

// Type exports
export type {
  ImportInfo,
  ComponentInfo,
  ParsedRSCData,
  RSCParserOptions,
  ResolvedRSCData
} from './types';

// Convenience function for one-step parsing and resolving
import { RSCParser } from './parser';
import { resolveReferences } from './resolver';
import { ResolvedRSCData } from './types';

/**
 * Parse and resolve an RSC payload in one step
 * @param payload The RSC payload string
 * @returns A fully resolved JSON object with all references replaced
 */
export function parseRSC(payload: string): ResolvedRSCData {
  const parser = new RSCParser();
  const parsed = parser.parse(payload);
  return resolveReferences(parsed);
}