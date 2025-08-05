import { ParsedRSCData, ComponentInfo, ResolvedRSCData } from './types';

/**
 * Resolve all references in parsed RSC data to create a fully nested JSON structure
 * @param data The parsed RSC data
 * @returns A fully resolved JSON object with all references replaced by their values
 */
export function resolveReferences(data: ParsedRSCData): ResolvedRSCData {
  const resolving = new Set<string>();
  
  // Helper function to get the actual value from a component
  const getComponentValue = (component: ComponentInfo): any => {
    // If it's just raw data stored as metadata
    if (component.type === 'Unknown' && component.metadata) {
      // If metadata is an array with just one element, return that element
      if (Array.isArray(component.metadata) && component.metadata.length === 1) {
        return component.metadata[0];
      }
      return component.metadata;
    }
    
    // If it's a ComplexComponent with metadata
    if (component.type === 'ComplexComponent' && component.metadata) {
      // If metadata is an array, return it as is
      if (Array.isArray(component.metadata)) {
        return component.metadata;
      }
      return component.metadata;
    }
    
    // If it's a React element, return its structure with resolved props
    if (component.type === 'ReactElement') {
      const result: any = {
        type: component.element || 'unknown',
        props: {}
      };
      
      // Copy props but resolve children separately
      if (component.props) {
        for (const [key, value] of Object.entries(component.props)) {
          if (key === 'children') {
            result.props.children = resolveValue(value, 'children');
          } else {
            result.props[key] = resolveValue(value, key);
          }
        }
      }
      
      return result;
    }
    
    // Default: return the raw component data
    return {
      type: component.type,
      id: component.id,
      element: component.element,
      props: component.props,
      metadata: component.metadata
    };
  };
  
  // Helper function to resolve a value
  const resolveValue = (value: any, path: string = ''): any => {
    if (typeof value === 'string') {
      // Check if it's a reference like $L1d7 or $L170
      if (value.startsWith('$L')) {
        const refId = value.substring(2);
        
        // Check for circular references
        if (resolving.has(refId)) {
          return `[Circular reference: ${value}]`;
        }
        
        // Mark as resolving
        resolving.add(refId);
        
        try {
          // Get the component
          const component = data.components.get(refId);
          if (component) {
            // Get the actual value and resolve it recursively
            const componentValue = getComponentValue(component);
            const resolved = resolveValue(componentValue, `${path}.${refId}`);
            resolving.delete(refId);
            return resolved;
          }
          
          // Check imports
          const importData = data.imports.get(refId);
          if (importData) {
            resolving.delete(refId);
            return {
              _type: 'import',
              name: importData.name,
              moduleId: importData.moduleId
            };
          }
        } finally {
          resolving.delete(refId);
        }
        
        // If we can't resolve it, keep the original reference
        return value;
      }
      // Handle $undefined
      if (value === '$undefined') {
        return undefined;
      }
      return value;
    }
    
    if (Array.isArray(value)) {
      return value.map((v, i) => resolveValue(v, `${path}[${i}]`));
    }
    
    if (value && typeof value === 'object') {
      const resolved: any = {};
      for (const [key, val] of Object.entries(value)) {
        resolved[key] = resolveValue(val, `${path}.${key}`);
      }
      return resolved;
    }
    
    return value;
  };
  
  // Build the complete resolved data structure
  const result: ResolvedRSCData = {
    imports: {},
    components: {}
  };
  
  // Add all imports
  for (const [id, importInfo] of data.imports) {
    result.imports[id] = {
      id: importInfo.id,
      name: importInfo.name,
      moduleId: importInfo.moduleId,
      exports: importInfo.exports
    };
  }
  
  // Resolve all components
  for (const [id, component] of data.components) {
    const componentValue = getComponentValue(component);
    result.components[id] = resolveValue(componentValue, `component_${id}`);
  }
  
  // If there's a root component, also include it as a top-level property
  const rootComponent = data.rootComponent || data.components.get('0');
  if (rootComponent) {
    const rootValue = getComponentValue(rootComponent);
    result.root = resolveValue(rootValue, 'root');
  }
  
  // If there are references, include them
  if (data.references.size > 0) {
    result.references = Object.fromEntries(data.references);
  }
  
  return result;
}