import { RSCParser, parseRSC, resolveReferences } from '../src';

describe('RSCParser', () => {
  let parser: RSCParser;

  beforeEach(() => {
    parser = new RSCParser();
  });

  describe('basic parsing', () => {
    it('should parse import chunks', () => {
      const payload = '1:I["moduleId",[],"ComponentName"]';
      const result = parser.parse(payload);
      
      expect(result.imports.size).toBe(1);
      expect(result.imports.get('1')).toEqual({
        id: '1',
        moduleId: 'moduleId',
        exports: [],
        name: 'ComponentName'
      });
    });

    it('should parse simple component chunks', () => {
      const payload = '170:["John Doe - Software Engineer"]';
      const result = parser.parse(payload);
      
      expect(result.components.size).toBe(1);
      expect(result.components.get('170')).toBeDefined();
      expect(result.components.get('170')?.metadata).toEqual(["John Doe - Software Engineer"]);
    });

    it('should parse React element components', () => {
      const payload = '0:[["$","div",null,{"className":"profile","children":"Hello"}]]';
      const result = parser.parse(payload);
      
      expect(result.components.size).toBe(1);
      const component = result.components.get('0');
      expect(component?.type).toBe('ReactElement');
      expect(component?.element).toBe('div');
      expect(component?.props?.className).toBe('profile');
    });

    it('should identify root component', () => {
      const payload = '0:[["$","div",null,{"className":"root"}]]';
      const result = parser.parse(payload);
      
      expect(result.rootComponent).toBeDefined();
      expect(result.rootComponent?.id).toBe('0');
    });
  });

  describe('reference handling', () => {
    it('should handle component references', () => {
      const payload = `
170:["John Doe - Software Engineer"]
1d7:[{"name":"Global Cybersecurity Advisor","title":"CISSP, CCSP","bio":"$L170"}]
0:[["$","div",null,{"className":"profile","children":"$L1d7"}]]
      `.trim();
      
      const result = parser.parse(payload);
      
      expect(result.components.size).toBe(3);
      expect(result.components.get('0')?.props?.children).toBe('$L1d7');
    });

    it('should handle import references', () => {
      const payload = `
1:I["moduleId",[],"Button"]
0:[["$","$L1",null,{"text":"Click me"}]]
      `.trim();
      
      const result = parser.parse(payload);
      
      const component = result.components.get('0');
      expect(component?.element).toBe('Button');
      expect(result.references.has('$L1')).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should handle empty payload', () => {
      const result = parser.parse('');
      
      expect(result.imports.size).toBe(0);
      expect(result.components.size).toBe(0);
      expect(result.references.size).toBe(0);
    });

    it('should handle $undefined values', () => {
      const payload = '0:[["$","div",null,{"data":"$undefined"}]]';
      const result = parser.parse(payload);
      
      expect(result.components.get('0')?.props?.data).toBeUndefined();
    });

    it('should handle malformed lines gracefully', () => {
      const payload = `
1:I["valid",[],"Component"]
invalid line
2:["valid component"]
      `.trim();
      
      const result = parser.parse(payload);
      
      expect(result.imports.size).toBe(1);
      expect(result.components.size).toBe(1);
    });
  });
});

describe('resolveReferences', () => {
  it('should resolve simple references', () => {
    const payload = `
170:["John Doe - Software Engineer"]
1d7:[{"name":"Global Cybersecurity Advisor","title":"CISSP, CCSP","bio":"$L170"}]
0:[["$","div",null,{"className":"profile","children":"$L1d7"}]]
    `.trim();
    
    const parser = new RSCParser();
    const parsed = parser.parse(payload);
    const resolved = resolveReferences(parsed);
    
    expect(resolved.root).toEqual({
      type: 'div',
      props: {
        className: 'profile',
        children: {
          name: 'Global Cybersecurity Advisor',
          title: 'CISSP, CCSP',
          bio: 'John Doe - Software Engineer'
        }
      }
    });
  });

  it('should resolve array of references', () => {
    const payload = `
170:["John Doe - Software Engineer"]
171:["Jane Smith - Product Manager"]
1d7:[{"name":"Global Cybersecurity Advisor","title":"CISSP, CCSP","bio":"$L170"}]
1d8:[{"name":"Chief Technology Officer","title":"MBA, PMP","bio":"$L171"}]
0:[["$","div",null,{"className":"profile-list","children":["$L1d7","$L1d8"]}]]
    `.trim();
    
    const resolved = parseRSC(payload);
    
    expect(resolved.root?.props?.children).toHaveLength(2);
    expect(resolved.root?.props?.children[0].bio).toBe('John Doe - Software Engineer');
    expect(resolved.root?.props?.children[1].bio).toBe('Jane Smith - Product Manager');
  });

  it('should handle circular references', () => {
    const payload = `
1:[{"ref":"$L2"}]
2:[{"ref":"$L1"}]
0:[["$","div",null,{"children":"$L1"}]]
    `.trim();
    
    const resolved = parseRSC(payload);
    
    expect(resolved.root?.props?.children).toEqual({ 
      ref: { 
        ref: '[Circular reference: $L1]' 
      } 
    });
  });

  it('should handle missing references gracefully', () => {
    const payload = `
0:[["$","div",null,{"children":"$L999"}]]
    `.trim();
    
    const resolved = parseRSC(payload);
    
    expect(resolved.root?.props?.children).toBe('$L999');
  });

  it('should resolve import references', () => {
    const payload = `
1:I["button-module",[],"Button"]
0:[["$","$L1",null,{"text":"Click me"}]]
    `.trim();
    
    const resolved = parseRSC(payload);
    
    expect(resolved.root?.type).toBe('Button');
    expect(resolved.root?.props?.text).toBe('Click me');
  });
});

describe('parseRSC convenience function', () => {
  it('should parse and resolve in one step', () => {
    const payload = `
170:["John Doe - Software Engineer"]
0:[["$","div",null,{"children":"$L170"}]]
    `.trim();
    
    const result = parseRSC(payload);
    
    expect(result.root?.props?.children).toBe('John Doe - Software Engineer');
    expect(result.components['170']).toBe('John Doe - Software Engineer');
  });
});

describe('real-world complex RSC test case', () => {
  it('should parse complex application RSC payload', () => {
    const payload = `1:I["030d6035cb3a997efb1cff7a008d2f89",[],"default"]
3:I["f54a4d9f94904eb227a6c1307124edd6",[],"ClientComponent"]
17:I["b55b61101826bcdf8a734370f7480e4e",[],"VisibleItemsProvider"]
2:["$","div",null,{"className":"af4cb238 _3d4328a2","children":["$","$L17",null,{"items":[["$","div",null,{"className":"_93af199a","style":{"width":"7.2rem"},"children":[]}]],"children":[["$","div",null,{"className":"_93af199a","style":{"width":"7.2rem"},"children":[]}]]}]}]
0:[["$","$L1",null,{"modelStates":[]}]]`;
    
    const parser = new RSCParser();
    const parsed = parser.parse(payload);
    
    expect(parsed.imports.size).toBe(3);
    expect(parsed.components.size).toBe(2);
    expect(parsed.imports.get('17')?.name).toBe('VisibleItemsProvider');
    
    const resolved = resolveReferences(parsed);
    expect(resolved.root?.type).toBe('default');
    expect(resolved.components['2']).toBeDefined();
  });
});