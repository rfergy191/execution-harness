#!/usr/bin/env node
'use strict';

/**
 * tools/gc-smoke.js
 * 
 * GC smoke test: Compiles and runs GC-heavy test programs to verify
 * garbage collector functionality. Useful for quick validation after
 * GC-related changes.
 * 
 * Usage:
 *   node tools/gc-smoke.js
 *   FREELANG_GC_LOG=1 node tools/gc-smoke.js  # With GC logging (future)
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Test cases: programs that exercise GC
const GC_TESTS = [
  {
    name: 'GC Pressure Test',
    file: 'tests/gc-pressure.flx',
    description: 'Allocates 5000+ temporary arrays to force multiple GC cycles'
  },
  {
    name: 'GC Reclaim Test',
    file: 'tests/gc-reclaim.flx',
    description: 'Verifies memory is actually reclaimed by GC'
  },
  {
    name: 'GC Smoke Test',
    file: 'tests/gc-smoke.flx',
    description: 'Basic GC functionality check'
  }
];

const ROOT_DIR = path.join(__dirname, '..');
const COMPILER = path.join(ROOT_DIR, 'freelang.js');
const BIN_DIR = path.join(ROOT_DIR, 'tests', 'bin');

// Colors for output
const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';

function log(msg, color = RESET) {
  console.log(`${color}${msg}${RESET}`);
}

function runTest(test) {
  const sourcePath = path.join(ROOT_DIR, test.file);
  const binName = path.basename(test.file, '.flx');
  const binPath = path.join(BIN_DIR, `${binName}.bin`);
  
  // Check if source file exists
  if (!fs.existsSync(sourcePath)) {
    log(`  ⚠ SKIP: ${test.file} not found`, YELLOW);
    return { status: 'skip' };
  }
  
  try {
    // Compile
    log(`  Compiling ${test.file}...`);
    execSync(`node "${COMPILER}" "${sourcePath}" "${binPath}"`, {
      cwd: ROOT_DIR,
      stdio: 'pipe'
    });
    
    // Run
    log(`  Running ${binName}...`);
    const output = execSync(`"${binPath}"`, {
      cwd: ROOT_DIR,
      stdio: 'pipe',
      timeout: 10000 // 10 second timeout
    });
    
    log(`  ✓ PASS`, GREEN);
    return { status: 'pass', output: output.toString() };
    
  } catch (error) {
    log(`  ✗ FAIL: ${error.message}`, RED);
    if (error.stdout) {
      log(`  stdout: ${error.stdout.toString().slice(0, 200)}`, RED);
    }
    if (error.stderr) {
      log(`  stderr: ${error.stderr.toString().slice(0, 200)}`, RED);
    }
    return { status: 'fail', error: error.message };
  }
}

function main() {
  log('='.repeat(60), CYAN);
  log('GC Smoke Test Suite', CYAN);
  log('='.repeat(60), CYAN);
  log('');
  
  // Ensure bin directory exists
  if (!fs.existsSync(BIN_DIR)) {
    fs.mkdirSync(BIN_DIR, { recursive: true });
  }
  
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  
  for (const test of GC_TESTS) {
    log(`\n${test.name}`, CYAN);
    log(`  ${test.description}`);
    
    const result = runTest(test);
    
    if (result.status === 'pass') {
      passed++;
    } else if (result.status === 'fail') {
      failed++;
    } else {
      skipped++;
    }
  }
  
  // Summary
  log('\n' + '='.repeat(60), CYAN);
  log('Summary:', CYAN);
  log(`  Passed:  ${passed}`, passed > 0 ? GREEN : RESET);
  log(`  Failed:  ${failed}`, failed > 0 ? RED : RESET);
  log(`  Skipped: ${skipped}`, skipped > 0 ? YELLOW : RESET);
  log('='.repeat(60), CYAN);
  
  if (failed > 0) {
    log('\n✗ Some tests failed', RED);
    process.exit(1);
  } else if (passed > 0) {
    log('\n✓ All tests passed', GREEN);
    process.exit(0);
  } else {
    log('\n⚠ No tests were run', YELLOW);
    process.exit(0);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { runTest, GC_TESTS };
