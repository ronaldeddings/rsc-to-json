/**
 * Types for React Server Components (RSC) Parser
 */

/**
 * Information about an imported module in the RSC payload
 */
export interface ImportInfo {
  id: string;
  moduleId: string;
  exports: string[];
  name: string;
}

/**
 * Information about a component in the RSC payload
 */
export interface ComponentInfo {
  id: string;
  type: 'ReactElement' | 'ComplexComponent' | 'Unknown';
  element?: string;
  props?: Record<string, any>;
  children?: any;
  metadata?: any;
}

/**
 * The parsed RSC data structure
 */
export interface ParsedRSCData {
  imports: Map<string, ImportInfo>;
  components: Map<string, ComponentInfo>;
  references: Map<string, string>;
  rootComponent?: ComponentInfo;
}

/**
 * Options for parsing RSC payloads
 */
export interface RSCParserOptions {
  /**
   * Whether to automatically resolve references in the output
   * @default true
   */
  resolveReferences?: boolean;
  
  /**
   * Whether to include debug information in the output
   * @default false
   */
  debug?: boolean;
}

/**
 * The resolved RSC data structure with all references replaced
 */
export interface ResolvedRSCData {
  imports: Record<string, ImportInfo>;
  components: Record<string, any>;
  root?: any;
  references?: Record<string, string>;
}