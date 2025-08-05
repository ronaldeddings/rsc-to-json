import { parseRSC, RSCParser, resolveReferences } from '../src';

// Example 1: Simple parsing with parseRSC
console.log('=== Example 1: Simple Parsing ===\n');

const simplePayload = `
170:["John Doe - Software Engineer"]
1d7:[{"name":"Global","title":"Boss","bio":"$L170"}]
0:[["$","div",null,{"className":"profile","children":"$L1d7"}]]
`;

const result = parseRSC(simplePayload);
console.log('Resolved JSON:');
console.log(JSON.stringify(result.root, null, 2));

// Example 2: Step-by-step parsing
console.log('\n=== Example 2: Step-by-Step Parsing ===\n');

const parser = new RSCParser();
const parsed = parser.parse(simplePayload);

console.log('Imports:', parsed.imports.size);
console.log('Components:', parsed.components.size);
console.log('References:', parsed.references.size);

// Example 3: Complex nested references
console.log('\n=== Example 3: Complex Nested References ===\n');

const complexPayload = `
170:["John Doe - Software Engineer"]
171:["Jane Smith - Product Manager"]
1d7:[{"name":"Global Cybersecurity Advisor","title":"CISSP, CCSP","bio":"$L170"}]
1d8:[{"name":"Chief Technology Officer","title":"MBA, PMP","bio":"$L171"}]
0:[["$","div",null,{"className":"profile-list","children":["$L1d7","$L1d8"]}]]
`;

const complexResult = parseRSC(complexPayload);
console.log('Profile List:');
console.log(JSON.stringify(complexResult.root, null, 2));

// Example 4: Complex Application RSC with Imports
console.log('\n=== Example 4: Complex Application RSC ===\n');

const complexAppPayload = `
1:I["030d6035cb3a997efb1cff7a008d2f89",[],"default"]
3:I["f54a4d9f94904eb227a6c1307124edd6",[],"ClientComponent"]
17:I["b55b61101826bcdf8a734370f7480e4e",[],"VisibleItemsProvider"]
2:["$","div",null,{"className":"af4cb238","children":["$","$L17",null,{"items":[["$","div",null,{"className":"item","children":[]}]]}]}]
0:[["$","$L1",null,{"modelStates":[]}]]
`;

const complexAppResult = parseRSC(complexAppPayload);
console.log('Complex App Components:');
console.log('- Root:', complexAppResult.root?.type);
console.log('- Imports:', Object.keys(complexAppResult.imports).length);
console.log('- Components:', Object.keys(complexAppResult.components).length);