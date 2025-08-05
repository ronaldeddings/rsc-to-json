import { ImportInfo, ComponentInfo, ParsedRSCData } from './types';

/**
 * Parser for React Server Components (RSC) network payloads
 */
export class RSCParser {
  private data: ParsedRSCData = {
    imports: new Map(),
    components: new Map(),
    references: new Map()
  };

  /**
   * Parse an RSC payload string into structured data
   * @param payload The RSC payload string
   * @returns Parsed RSC data structure
   */
  parse(payload: string): ParsedRSCData {
    // Reset data for new parse
    this.data = {
      imports: new Map(),
      components: new Map(),
      references: new Map()
    };

    const lines = payload.split('\n').filter(line => line.trim());
    
    // First pass: parse all chunks
    for (const line of lines) {
      this.parseLine(line);
    }
    
    // Second pass: resolve references and identify root component
    this.resolveReferences();
    
    return this.data;
  }

  private parseLine(line: string): void {
    // Handle import chunks (format: ID:I[...])
    const importMatch = line.match(/^(\w+):I\[(.+)\]$/);
    if (importMatch) {
      this.parseImport(importMatch[1], importMatch[2]);
      return;
    }

    // Handle model chunks (format: ID:[...])
    const modelMatch = line.match(/^(\w+):\[(.+)\]$/);
    if (modelMatch) {
      this.parseModel(modelMatch[1], `[${modelMatch[2]}]`);
      return;
    }

    // Handle error chunks (format: ID:E{...})
    const errorMatch = line.match(/^(\w+):E\{(.+)\}$/);
    if (errorMatch) {
      this.parseError(errorMatch[1], errorMatch[2]);
      return;
    }

    // Handle hint chunks (format: ID:H[...])
    const hintMatch = line.match(/^(\w+):H\[(.+)\]$/);
    if (hintMatch) {
      this.parseHint(hintMatch[1], hintMatch[2]);
      return;
    }
  }

  private parseImport(id: string, data: string): void {
    try {
      const parsed = JSON.parse(`[${data}]`);
      const [moduleId, exports, name] = parsed;
      
      const importInfo: ImportInfo = {
        id,
        moduleId: moduleId || '',
        exports: exports || [],
        name: name || 'default'
      };
      
      this.data.imports.set(id, importInfo);
    } catch (e) {
      console.error(`Failed to parse import ${id}:`, e);
    }
  }

  private parseModel(id: string, data: string): void {
    try {
      const parsed = JSON.parse(data);
      const component = this.parseComponent(id, parsed);
      
      if (component) {
        this.data.components.set(id, component);
        // ID "0" is typically the root component
        if (id === '0') {
          this.data.rootComponent = component;
        }
      }
    } catch (e) {
      console.error(`Failed to parse model ${id}:`, e);
    }
  }

  private parseError(id: string, data: string): void {
    // Store errors as components with type 'Error'
    this.data.components.set(id, {
      id,
      type: 'Unknown',
      metadata: { error: data }
    });
  }

  private parseHint(id: string, data: string): void {
    // Store hints as components with type 'Hint'
    this.data.components.set(id, {
      id,
      type: 'Unknown',
      metadata: { hint: data }
    });
  }

  private parseComponent(id: string, data: any): ComponentInfo | null {
    if (!Array.isArray(data) || data.length === 0) {
      // Handle non-array data
      return {
        id,
        type: 'Unknown',
        metadata: data
      };
    }

    // Handle React element format ["$", element, reserved, props]
    if (data[0] === "$" && data.length >= 4) {
      const [, element, , props] = data;
      return {
        id,
        type: 'ReactElement',
        element: this.resolveElement(element),
        props: this.cleanProps(props),
        children: props?.children
      };
    }

    // Handle component with metadata
    if (data.length > 1) {
      const [componentData, ...metadata] = data;
      const component = this.parseComponent(id + '_inner', componentData);
      
      if (component) {
        component.id = id;
        component.metadata = metadata;
        return component;
      }
      
      return {
        id,
        type: 'ComplexComponent',
        metadata
      };
    }

    // Single value in array - check if it's a nested React element
    if (data.length === 1) {
      const innerData = data[0];
      // If the single element is itself an array that looks like a React element
      if (Array.isArray(innerData) && innerData[0] === "$") {
        return this.parseComponent(id, innerData);
      }
    }

    // Single value in array
    return {
      id,
      type: 'Unknown',
      metadata: data
    };
  }

  private resolveElement(element: string): string {
    // Handle references like $L1, $L17
    if (element?.startsWith('$L')) {
      const refId = element.substring(2);
      // Track the reference
      this.data.references.set(element, refId);
      const importInfo = this.data.imports.get(refId);
      return importInfo ? importInfo.name : element;
    }
    return element;
  }

  private cleanProps(props: any): any {
    if (!props || typeof props !== 'object') return props;
    
    // Handle arrays differently to preserve array structure
    if (Array.isArray(props)) {
      return props.map(item => {
        if (item === '$undefined') {
          return undefined;
        } else if (typeof item === 'object' && item !== null) {
          return this.cleanProps(item);
        } else {
          return item;
        }
      });
    }
    
    const cleaned: any = {};
    for (const [key, value] of Object.entries(props)) {
      // Replace $undefined with actual undefined
      if (value === '$undefined') {
        cleaned[key] = undefined;
      } else if (typeof value === 'object' && value !== null) {
        cleaned[key] = this.cleanProps(value);
      } else {
        cleaned[key] = value;
      }
    }
    return cleaned;
  }

  private resolveReferences(): void {
    // Build reference map for components that reference imports
    for (const [id, component] of this.data.components) {
      if (component.element?.startsWith('$L')) {
        const refId = component.element.substring(2);
        this.data.references.set(component.element, refId);
      }
      
      // Also check for references in props
      if (component.props) {
        this.findReferencesInObject(component.props);
      }
    }
  }

  private findReferencesInObject(obj: any): void {
    if (!obj || typeof obj !== 'object') return;
    
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string' && value.startsWith('$L')) {
        const refId = value.substring(2);
        this.data.references.set(value, refId);
      } else if (Array.isArray(value)) {
        value.forEach(item => this.findReferencesInObject(item));
      } else if (typeof value === 'object' && value !== null) {
        this.findReferencesInObject(value);
      }
    }
  }
}