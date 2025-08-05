#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { parseRSC } from './index.js';

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function printUsage() {
  console.log(`
${colors.cyan}RSC to JSON CLI${colors.reset}

${colors.yellow}Usage:${colors.reset}
  rsc-to-json <input-file> <output-file>
  rsc-to-json --help

${colors.yellow}Arguments:${colors.reset}
  <input-file>   Path to RSC file to parse
  <output-file>  Path to output JSON file

${colors.yellow}Examples:${colors.reset}
  rsc-to-json input.rsc output.json
  rsc-to-json ./data/payload.rsc ./parsed/result.json

${colors.yellow}Options:${colors.reset}
  --pretty       Pretty print JSON output (default: true)
  --no-pretty    Compact JSON output
  --help, -h     Show this help message
`);
}

function error(message: string) {
  console.error(`${colors.red}Error:${colors.reset} ${message}`);
  process.exit(1);
}

function success(message: string) {
  console.log(`${colors.green}✓${colors.reset} ${message}`);
}

function info(message: string) {
  console.log(`${colors.blue}ℹ${colors.reset} ${message}`);
}

// Parse command line arguments
const args = process.argv.slice(2);

// Check for help flag
if (args.includes('--help') || args.includes('-h') || args.length === 0) {
  printUsage();
  process.exit(0);
}

// Check for required arguments
if (args.length < 2) {
  error('Missing required arguments. Use --help for usage information.');
}

// Get file paths
const inputFile = args[0];
const outputFile = args[1];

// Check for pretty print option
const prettyPrint = !args.includes('--no-pretty');

// Resolve absolute paths
const inputPath = resolve(process.cwd(), inputFile);
const outputPath = resolve(process.cwd(), outputFile);

info(`Reading RSC file: ${inputPath}`);

try {
  // Read input file
  const rscContent = readFileSync(inputPath, 'utf-8');
  info(`File size: ${(rscContent.length / 1024).toFixed(2)} KB`);

  // Parse RSC content
  info('Parsing RSC payload...');
  const startTime = Date.now();
  const result = parseRSC(rscContent);
  const parseTime = Date.now() - startTime;
  
  success(`Parsed in ${parseTime}ms`);
  
  // Count components and imports
  const componentCount = Object.keys(result.components).length;
  const importCount = Object.keys(result.imports).length;
  info(`Found ${componentCount} components and ${importCount} imports`);

  // Convert to JSON
  const jsonOutput = prettyPrint 
    ? JSON.stringify(result, null, 2)
    : JSON.stringify(result);

  // Write output file
  info(`Writing JSON to: ${outputPath}`);
  writeFileSync(outputPath, jsonOutput, 'utf-8');
  
  const outputSize = (jsonOutput.length / 1024).toFixed(2);
  success(`Output written successfully (${outputSize} KB)`);

  // Print summary
  console.log(`\n${colors.cyan}Summary:${colors.reset}`);
  console.log(`  Input:      ${inputFile} (${(rscContent.length / 1024).toFixed(2)} KB)`);
  console.log(`  Output:     ${outputFile} (${outputSize} KB)`);
  console.log(`  Components: ${componentCount}`);
  console.log(`  Imports:    ${importCount}`);
  console.log(`  Parse time: ${parseTime}ms`);
  
} catch (err) {
  if (err instanceof Error) {
    if (err.message.includes('ENOENT')) {
      error(`File not found: ${inputPath}`);
    } else if (err.message.includes('EACCES')) {
      error(`Permission denied: ${err.message.includes(inputPath) ? inputPath : outputPath}`);
    } else {
      error(`Failed to parse RSC: ${err.message}`);
    }
  } else {
    error('An unknown error occurred');
  }
}